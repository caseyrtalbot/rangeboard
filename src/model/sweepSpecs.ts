/**
 * Pure factor-sweep specifications (ids, bounds, and environment presets) shared
 * between the lazy Fragility/SweepMap UI and the worker-only `sweepFactors.ts`
 * scenario mutator. Keeping these runtime-import-free keeps `sweepFactors.ts` out
 * of the lazy AnalysisPanel chunk so Rolldown merges `store` into the entry chunk.
 */
import type { EnvironmentSpec } from './types'

/** The factors a sweep can vary. */
export type SweepFactorId =
  'threatAltitudeFt' | 'threatSpeedMps' | 'approachAzimuthDeg' | 'raidSize' | 'environmentPreset'

/** One swept factor and its grid values (2 to 6; the UI caps the grid at 36 cells). */
export interface SweepFactor {
  id: SweepFactorId
  values: number[] | string[]
}

/** Fewest and most values one factor may take. */
export const SWEEP_VALUES_MIN = 2
export const SWEEP_VALUES_MAX = 6

/**
 * Environment presets a sweep can select. Each sets the categorical
 * covariates the sensor model reads (sensorEnv.ts) and leaves wind,
 * temperature and field elevation as the scenario has them: those are the
 * range's own numbers and no preset invents new ones. Visibility follows the
 * precipitation default (VISIBILITY_BY_PRECIP).
 */
export const SWEEP_ENVIRONMENT_PRESETS: ReadonlyArray<{
  id: string
  label: string
  set: Pick<EnvironmentSpec, 'precipitation' | 'light' | 'emBackground'>
}> = [
  {
    id: 'clear-day',
    label: 'Clear day',
    set: { precipitation: 'clear', light: 'day', emBackground: 'rural' },
  },
  {
    id: 'clear-night',
    label: 'Clear night',
    set: { precipitation: 'clear', light: 'night', emBackground: 'rural' },
  },
  {
    id: 'rain-day',
    label: 'Rain, day',
    set: { precipitation: 'rain', light: 'day', emBackground: 'rural' },
  },
  {
    id: 'fog-day',
    label: 'Fog, day',
    set: { precipitation: 'fog', light: 'day', emBackground: 'rural' },
  },
  {
    id: 'urban-day',
    label: 'Urban clutter, day',
    set: { precipitation: 'clear', light: 'day', emBackground: 'urban' },
  },
  {
    id: 'urban-night',
    label: 'Urban clutter, night',
    set: { precipitation: 'clear', light: 'night', emBackground: 'urban' },
  },
]
