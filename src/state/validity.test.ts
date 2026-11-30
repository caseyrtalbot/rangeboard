import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import firingFixture from '../../docs/field-te/evidence/onboarding-2026-09-04/firing-scenario.json'
import type { RunValidityAssessment } from '../analysis/runValidity'
import { assessRunValidity } from '../analysis/runValidity'
import { trialForecast, trialResultOf } from '../analysis/trialResult'
import { parseAutosave } from '../io/persist'
import type { Override } from '../model/libraryField'
import { mixedTrial } from '../playback/__fixtures__/trialFixture'
import { runTrial } from '../playback/trial'
import { createTrialManifest } from '../playback/trialTypes'
import { analysisBasisSignature } from './analysisBasis'
import { freshPlayback, IDLE_TRIAL } from './runState'
import type { BoardPhase } from './runState'
import { useStore } from './store'
import type { Store } from './store'
import { forecastValidityOf, resolvePhaseValidity, usePhaseValidity } from './validity'
import type { PhaseValidity } from './validity'

const capturedSelectors = vi.hoisted(() => [] as Array<(s: Store) => unknown>)
vi.mock('./store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./store')>()
  const wrapped = Object.assign(
    ((selector?: (s: Store) => unknown) => {
      if (selector) capturedSelectors.push(selector)
      return actual.useStore(selector as never)
    }) as typeof actual.useStore,
    actual.useStore,
  )
  return { ...actual, useStore: wrapped }
})

const original = useStore.getState()
afterEach(() => {
  capturedSelectors.length = 0
  vi.restoreAllMocks()
  useStore.setState(original)
  Object.assign(useStore.getInitialState(), original)
})

function readHook(phase: BoardPhase, enabled = true): PhaseValidity {
  let value: PhaseValidity | undefined
  function Probe() {
    value = usePhaseValidity(phase, enabled)
    return null
  }
  Object.assign(useStore.getInitialState(), useStore.getState())
  renderToStaticMarkup(createElement(Probe))
  return value!
}

function completedFiringTrial(validity?: RunValidityAssessment | null, overrides?: Override[]) {
  const scenario = parseAutosave(JSON.stringify(firingFixture))
  const signature = analysisBasisSignature(scenario)
  const manifest = createTrialManifest(scenario, 'run-validity-1', signature, {
    ...(overrides ? { overrides } : {}),
  })
  const baseResult = runTrial(scenario, manifest)
  const result = validity === undefined ? baseResult : Object.assign({}, baseResult, { validity })
  const view = trialResultOf(scenario, manifest, result)
  return { scenario, manifest, result, view }
}

describe('validity', () => {
  it('memoizes forecastValidityOf per scenario reference', () => {
    const scenario = parseAutosave(JSON.stringify(firingFixture))
    const first = forecastValidityOf(scenario)
    const second = forecastValidityOf(scenario)
    expect(second).toBe(first)
    expect(first.findings.some((f) => f.id === 'spawn-in-ring')).toBe(true)
    const copy = { ...scenario }
    expect(forecastValidityOf(copy)).not.toBe(first)
  })

  it('resolves forecast in Prepare and Execute and trial/pending/forecast-fallback in Analyze', () => {
    const customValidity: RunValidityAssessment = {
      validity: 'valid',
      findings: [],
    }
    const { scenario, manifest, result, view } = completedFiringTrial(customValidity)
    const selection = { status: 'ready' as const, runId: manifest.runId, scenario, result }
    const forecast = forecastValidityOf(scenario)
    expect(forecast.findings.length).toBeGreaterThan(0)

    // Prepare & Execute read forecast.
    expect(
      resolvePhaseValidity({
        phase: 'prepare',
        scenario,
        selection,
        started: true,
        complete: true,
        horizon: view.durationS,
      }),
    ).toEqual({ assessment: forecast, source: 'forecast' })
    expect(
      resolvePhaseValidity({
        phase: 'execute',
        scenario,
        selection,
        started: true,
        complete: true,
        horizon: view.durationS,
      }),
    ).toEqual({ assessment: forecast, source: 'forecast' })

    // Analyze before completion is pending.
    expect(
      resolvePhaseValidity({
        phase: 'analyze',
        scenario,
        selection: { status: 'idle', runId: manifest.runId },
        started: false,
        complete: false,
        horizon: 0,
      }),
    ).toEqual({ assessment: null, source: 'trial' })
    expect(
      resolvePhaseValidity({
        phase: 'analyze',
        scenario,
        selection,
        started: true,
        complete: true,
        horizon: Math.max(0, view.durationS - 1),
      }),
    ).toEqual({ assessment: null, source: 'trial' })

    // Analyze after completion uses captured view.validity.
    expect(
      resolvePhaseValidity({
        phase: 'analyze',
        scenario,
        selection,
        started: true,
        complete: true,
        horizon: view.durationS,
      }),
    ).toEqual({ assessment: customValidity, source: 'trial' })

    // Analyze after completion without view.validity falls back to trialForecast(view).
    const noCaptured = completedFiringTrial(undefined)
    const noCapturedSelection = {
      status: 'ready' as const,
      runId: noCaptured.manifest.runId,
      scenario: noCaptured.scenario,
      result: noCaptured.result,
    }
    const expectedFallback = assessRunValidity(
      noCaptured.view.scenario,
      trialForecast(noCaptured.view).assessments,
    )
    expect(
      resolvePhaseValidity({
        phase: 'analyze',
        scenario: noCaptured.scenario,
        selection: noCapturedSelection,
        started: true,
        complete: true,
        horizon: noCaptured.view.durationS,
      }),
    ).toEqual({ assessment: expectedFallback, source: 'forecast' })
  })

  it('skips work when disabled', () => {
    const { scenario, manifest, result, view } = completedFiringTrial({
      validity: 'valid',
      findings: [],
    })
    useStore.setState({
      scenario,
      playback: {
        ...freshPlayback(1),
        runId: manifest.runId,
        startedAtMs: 1,
        completedAtMs: 2,
        phase: 'complete',
        simTimeS: view.durationS,
        observedThroughS: view.durationS,
      },
      trial: { ...IDLE_TRIAL, status: 'ready', scenario, manifest, result },
    })
    expect(readHook('execute', false)).toEqual({ assessment: null, source: 'forecast' })
    expect(readHook('analyze', false)).toEqual({ assessment: null, source: 'trial' })
  })

  it('returns constant trial/horizon selector values outside analyze during 10 Hz Execute playback ticks', () => {
    const { scenario, manifest, result } = mixedTrial()
    const tick1: Store = {
      ...useStore.getState(),
      scenario,
      ui: { ...useStore.getState().ui, boardPhase: 'execute' },
      playback: {
        ...freshPlayback(1),
        runId: manifest.runId,
        startedAtMs: 1,
        playing: true,
        phase: 'running',
        simTimeS: 1.0,
        observedThroughS: 1.0,
      },
      trial: { ...IDLE_TRIAL, status: 'ready', scenario, manifest, result },
    }
    const tick2: Store = {
      ...tick1,
      playback: {
        ...tick1.playback,
        simTimeS: 1.1,
        observedThroughS: 1.1,
        completedAtMs: 2,
      },
      trial: { ...IDLE_TRIAL, status: 'preparing', scenario, manifest },
    }

    for (const phase of ['prepare', 'execute'] as const) {
      capturedSelectors.length = 0
      useStore.setState(tick1)
      const first = readHook(phase)
      expect(capturedSelectors.length).toBeGreaterThan(0)
      for (const selector of capturedSelectors) {
        expect(Object.is(selector(tick1), selector(tick2))).toBe(true)
      }
      useStore.setState(tick2)
      const second = readHook(phase)
      expect(second.source).toBe('forecast')
      expect(second.assessment).toBe(first.assessment)
    }
  })
})
