import type { BoardPhase } from '../state/runState'
import { useStore } from '../state/store'
import { usePhaseValidity } from '../state/validity'
import { BoardPreparation } from './BoardPreparation'
import { ValidityLine } from './analysis/ValidityLine'
import { CompareScreen } from './analysis/screens/CompareScreen'
import { FragilityScreen } from './analysis/screens/FragilityScreen'
import { NowScreen } from './analysis/screens/NowScreen'
import { OutcomeScreen } from './analysis/screens/OutcomeScreen'
import { PlacementScreen } from './analysis/screens/PlacementScreen'
import { PHASE_SCREENS } from './analysis/screens/navigation'
import type { AnalysisScreen } from './analysis/screens/navigation'

interface AnalysisPanelProps {
  phase?: BoardPhase
  screen?: AnalysisScreen
}

/**
 * D1: the Validity line for a phase. Prepare and Execute read the forecast picture;
 * Analyze reads the completed trial (else its forecast), or PENDING before completion.
 * Shares `usePhaseValidity` with StatusBar so button and line always agree.
 */
export function PanelValidity({ phase }: { phase: BoardPhase }) {
  const scenario = useStore((s) => s.scenario)
  // Execute shows the line only while the status bar holds it open (D10).
  const shown = useStore((s) => phase !== 'execute' || s.ui.validityOpen)
  const validity = usePhaseValidity(phase, shown)
  if (!shown) return null
  return (
    <ValidityLine
      phase={phase}
      assessment={validity.assessment}
      source={validity.source}
      entities={scenario.entities}
    />
  )
}

export function AnalysisPanel({ phase = 'execute', screen }: AnalysisPanelProps) {
  const active =
    PHASE_SCREENS[phase].find((option) => option.v === screen)?.v ?? PHASE_SCREENS[phase][0].v
  // The line sits above the scrolling body, so it stays under the tab row.
  if (active === 'inputs')
    return (
      <>
        <PanelValidity phase={phase} />
        <BoardPreparation />
      </>
    )

  return (
    <>
      <PanelValidity phase={phase} />
      <div className="inspector-body analysis-panel">
        {active === 'fragility' && <FragilityScreen />}
        {active === 'placement' && <PlacementScreen />}
        {active === 'now' && <NowScreen />}
        {active === 'outcome' && <OutcomeScreen />}
        {active === 'compare' && <CompareScreen />}
      </div>
    </>
  )
}
