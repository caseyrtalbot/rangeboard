import { useMemo } from 'react'
import { engagementPicture } from '../analysis/impact'
import { assessRunValidity } from '../analysis/runValidity'
import type { RunValidityAssessment } from '../analysis/runValidity'
import { trialForecast, trialResultOf } from '../analysis/trialResult'
import type { TrialResultView } from '../analysis/trialResult'
import type { Scenario } from '../model/types'
import type { BoardPhase } from './runState'
import { selectRunComplete } from './selectors'
import { useStore } from './store'
import { selectTrialHorizon, selectTrialSelection } from './trialSelectors'
import type { TrialSelection } from './trialSelectors'

export interface PhaseValidity {
  assessment: RunValidityAssessment | null
  source: 'forecast' | 'trial'
}

export interface PhaseValidityInput {
  phase: BoardPhase
  scenario: Scenario | null
  selection: TrialSelection
  started: boolean
  complete: boolean
  horizon: number
  enabled?: boolean
}

/** The selection outside Analyze: a constant, so the hook subscribes to no change. */
const NO_SELECTION: TrialSelection = { status: 'idle', runId: '' }
const forecastCache = new WeakMap<Scenario, RunValidityAssessment>()
const trialForecastCache = new WeakMap<TrialResultView, RunValidityAssessment>()

/**
 * Deterministic forecast validity assessment for a scenario, cached by scenario
 * reference. Reused by Prepare/Execute phase validity and the forecast-only
 * `Spawn in ring` status chip.
 */
export function forecastValidityOf(scenario: Scenario): RunValidityAssessment {
  const cached = forecastCache.get(scenario)
  if (cached) return cached
  const assessment = assessRunValidity(scenario, engagementPicture(scenario).assessments)
  forecastCache.set(scenario, assessment)
  return assessment
}

function trialForecastValidityOf(view: TrialResultView): RunValidityAssessment {
  const cached = trialForecastCache.get(view)
  if (cached) return cached
  const assessment = assessRunValidity(view.scenario, trialForecast(view).assessments)
  trialForecastCache.set(view, assessment)
  return assessment
}

/**
 * Resolve the validity assessment and source for a board phase:
 * - Prepare and Execute read the deterministic forecast picture.
 * - Analyze reads the completed trial's captured `view.validity`, or the trial's
 *   own forecast assessment when the trial carries no captured assessment (as the
 *   Outcome record does), or `null` (PENDING) before the trial completes.
 */
export function resolvePhaseValidity({
  phase,
  scenario,
  selection,
  started,
  complete,
  horizon,
  enabled = true,
}: PhaseValidityInput): PhaseValidity {
  if (!enabled) return { assessment: null, source: phase === 'analyze' ? 'trial' : 'forecast' }
  if (phase !== 'analyze') {
    return {
      assessment: scenario ? forecastValidityOf(scenario) : null,
      source: 'forecast',
    }
  }
  if (selection.status !== 'ready' || !started || !complete) {
    return { assessment: null, source: 'trial' }
  }
  const view = trialResultOf(selection.scenario, selection.result.manifest, selection.result)
  if (horizon < view.durationS) return { assessment: null, source: 'trial' }
  return view.validity
    ? { assessment: view.validity, source: 'trial' }
    : { assessment: trialForecastValidityOf(view), source: 'forecast' }
}

/**
 * Shared validity hook for StatusBar and PanelValidity. Outside Analyze, trial
 * and horizon selectors return constants so 10 Hz Execute playback ticks do not
 * re-render subscribers.
 */
export function usePhaseValidity(phase: BoardPhase, enabled = true): PhaseValidity {
  const readForecast = enabled && phase !== 'analyze'
  const readTrial = enabled && phase === 'analyze'
  const scenario = useStore((s) => (readForecast ? s.scenario : null))
  const selection = useStore((s) => (readTrial ? selectTrialSelection(s) : NO_SELECTION))
  const started = useStore((s) => readTrial && s.playback.startedAtMs != null)
  const complete = useStore((s) => readTrial && selectRunComplete(s))
  const horizon = useStore((s) =>
    readTrial && selectRunComplete(s) ? selectTrialHorizon(s, s.playback.observedThroughS) : 0,
  )
  return useMemo(
    () =>
      resolvePhaseValidity({
        phase,
        scenario,
        selection,
        started,
        complete,
        horizon,
        enabled,
      }),
    [phase, scenario, selection, started, complete, horizon, enabled],
  )
}
