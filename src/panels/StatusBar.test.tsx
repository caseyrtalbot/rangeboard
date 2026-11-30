import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import fixture from '../../docs/field-te/evidence/onboarding-2026-09-04/firing-scenario.json'
import { engagementPicture } from '../analysis/impact'
import type { RunValidityAssessment } from '../analysis/runValidity'
import { assessRunValidity } from '../analysis/runValidity'
import { trialForecast, trialResultOf } from '../analysis/trialResult'
import { parseAutosave } from '../io/persist'
import { emptyScenario } from '../model/seed'
import { runSettings } from '../model/types'
import { runTrial } from '../playback/trial'
import { createTrialManifest } from '../playback/trialTypes'
import { analysisBasisSignature } from '../state/analysisBasis'
import { freshPlayback, IDLE_TRIAL } from '../state/runState'
import { useStore } from '../state/store'
import { PanelValidity } from './AnalysisPanel'
import { StatusBar } from './StatusBar'

function render(): string {
  Object.assign(useStore.getInitialState(), useStore.getState())
  return renderToStaticMarkup(<StatusBar />)
}

function renderPanelValidity(phase: 'prepare' | 'execute' | 'analyze'): string {
  Object.assign(useStore.getInitialState(), useStore.getState())
  return renderToStaticMarkup(<PanelValidity phase={phase} />)
}

function installFiringTrial({
  completed,
  validity,
}: {
  completed: boolean
  validity?: RunValidityAssessment | null
}) {
  const scenario = parseAutosave(JSON.stringify(fixture))
  const signature = analysisBasisSignature(scenario)
  const manifest = createTrialManifest(scenario, 'run-sb-1', signature)
  const raw = runTrial(scenario, manifest)
  const result = validity === undefined ? raw : Object.assign({}, raw, { validity })
  const view = trialResultOf(scenario, manifest, result)
  useStore.setState({
    scenario,
    playback: {
      ...freshPlayback(1),
      runId: manifest.runId,
      startedAtMs: completed ? 1 : null,
      completedAtMs: completed ? 2 : null,
      phase: completed ? 'complete' : 'ready',
      simTimeS: completed ? view.durationS : 0,
      observedThroughS: completed ? view.durationS : 0,
    },
    trial: completed
      ? { ...IDLE_TRIAL, status: 'ready', scenario, manifest, result }
      : { ...IDLE_TRIAL },
  })
  return { scenario, view }
}

/** The text of the status bar with tags removed, one space between cells. */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

describe('status bar', () => {
  beforeEach(() => {
    useStore.getState().replaceScenario(emptyScenario())
    useStore.getState().setBoardPhase('prepare')
    useStore.getState().setValidityOpen(false)
    useStore.getState().setUnits('aviation')
  })

  it('lists run id, phase, clock, seed, MC, ROE, units and validity in order', () => {
    const html = render()
    const seed = runSettings(useStore.getState().scenario).seed
    const cells = [
      'RUN-',
      useStore.getState().playback.phase,
      'T+0:00 / ',
      `seed ${seed}`,
      'MC — / ',
      'ROE ',
      'nm · kt · ft AGL',
      'Validity ',
    ]
    const flat = text(html)
    const at = cells.map((cell) => flat.indexOf(cell))
    expect(at.every((i) => i >= 0)).toBe(true)
    expect(at).toEqual([...at].sort((a, b) => a - b))
    expect(html).toContain('class="status-bar" role="group" aria-label="Run status"')
    expect(html).toContain('title="ROE · click to change"')
  })

  it('reads the units cell from the saved view', () => {
    useStore.getState().setUnits('metric')
    expect(render()).toContain('km · m/s · ft AGL')
  })

  it('makes the validity cell a frameless button (D10)', () => {
    expect(render()).toContain(
      '<button type="button" class="sb-validity" title="Open the validity findings">Validity ',
    )
  })

  it('tags validity findings with LIMITS', () => {
    useStore.getState().replaceScenario(parseAutosave(JSON.stringify(fixture)))
    const html = render()
    expect(html).toMatch(/Validity [1-9]\d*<span class="sb-limits">LIMITS<\/span>/)
  })

  it('writes status chips in sentence case and makes the spawn chip a button', () => {
    useStore.getState().replaceScenario(parseAutosave(JSON.stringify(fixture)))
    const html = render()

    expect(html).toMatch(/<button type="button" class="status-chip"[^>]*>.*Spawn in ring 1</)
    expect(html).toContain('class="status-inline"')
    expect(html).not.toContain('Spawn In Ring')
    expect(html).not.toContain('WEZ On')
    expect(html).not.toContain('Env Derate')
  })

  it('agrees with PanelValidity in Analyze when completed trial validity differs from forecast, while Spawn in ring stays forecast-driven', () => {
    const trialValidity: RunValidityAssessment = {
      validity: 'valid-limited',
      findings: [
        {
          id: 'unvalidated-model',
          severity: 'limiting',
          uasIds: [],
          gates: ['detect'],
          message: 'One trial-only limitation.',
        },
      ],
    }
    const { scenario } = installFiringTrial({ completed: true, validity: trialValidity })
    const forecastCount = assessRunValidity(scenario, engagementPicture(scenario).assessments)
      .findings.length
    expect(forecastCount).not.toBe(trialValidity.findings.length)

    useStore.getState().setBoardPhase('analyze')
    const bar = render()
    const panel = renderPanelValidity('analyze')

    expect(bar).toContain('Validity 1<span class="sb-limits">LIMITS</span>')
    expect(panel).toContain('<span class="vline-label">Trial validity</span>')
    expect(panel).toContain('<span class="vline-count">1 finding</span>')
    // Spawn in ring stays tied to forecast even though trial validity omits it.
    expect(bar).toMatch(/<button type="button" class="status-chip"[^>]*>.*Spawn in ring 1</)
  })

  it('shows Validity — without LIMITS in Analyze before a trial completes, matching PENDING', () => {
    installFiringTrial({ completed: false })
    useStore.getState().setBoardPhase('analyze')
    const bar = render()
    const panel = renderPanelValidity('analyze')

    expect(bar).toContain('>Validity —</button>')
    expect(bar).not.toContain('sb-limits')
    expect(panel).toContain('vline-pending')
    expect(panel).toContain('PENDING')
    // Forecast-driven Spawn in ring chip remains visible.
    expect(bar).toMatch(/<button type="button" class="status-chip"[^>]*>.*Spawn in ring 1</)
  })

  it('agrees with PanelValidity on trialForecast fallback when completed trial has no captured validity', () => {
    const { view } = installFiringTrial({ completed: true })
    expect(view.validity).toBeNull()
    const expectedCount = assessRunValidity(view.scenario, trialForecast(view).assessments).findings
      .length
    expect(expectedCount).toBeGreaterThan(0)

    useStore.getState().setBoardPhase('analyze')
    const bar = render()
    const panel = renderPanelValidity('analyze')

    expect(bar).toContain(`Validity ${expectedCount}<span class="sb-limits">LIMITS</span>`)
    expect(panel).toContain('<span class="vline-label">Forecast validity</span>')
    expect(panel).toContain(
      `<span class="vline-count">${expectedCount} ${expectedCount === 1 ? 'finding' : 'findings'}</span>`,
    )
  })

  it('agrees with PanelValidity on forecast count in Prepare and Execute', () => {
    const { scenario } = installFiringTrial({
      completed: true,
      validity: { validity: 'valid', findings: [] },
    })
    const forecastCount = assessRunValidity(scenario, engagementPicture(scenario).assessments)
      .findings.length
    expect(forecastCount).toBeGreaterThan(0)

    for (const phase of ['prepare', 'execute'] as const) {
      useStore.getState().setBoardPhase(phase)
      if (phase === 'execute') useStore.getState().setValidityOpen(true)
      const bar = render()
      const panel = renderPanelValidity(phase)
      expect(bar).toContain(`Validity ${forecastCount}<span class="sb-limits">LIMITS</span>`)
      expect(panel).toContain('<span class="vline-label">Forecast validity</span>')
      expect(panel).toContain(
        `<span class="vline-count">${forecastCount} ${forecastCount === 1 ? 'finding' : 'findings'}</span>`,
      )
    }
  })
})
