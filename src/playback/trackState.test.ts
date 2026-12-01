import { describe, expect, it } from 'vitest'
import { emptyScenario } from '../model/seed'
import { profileFor } from '../model/integration'
import type { Connection, Entity, FlightPath, Scenario, SpecModel, Vec2 } from '../model/types'
import { assessAllThreats } from './sim'
import type { AttritionReport, EngagementEvent } from './attritionReport'
import { resolveEngagements } from './attrition'
import { deadTimeOf } from './deadTimes'
import {
  BEAM_DISPLAY_S,
  buildTrackTimeline,
  effectorEngagementMode,
  effectorStatesAt,
  PHASE_STYLE,
  shotsInFlightAt,
  trialShotTimelineOf,
} from './trackState'

function event(over: Partial<EngagementEvent>): EngagementEvent {
  return {
    tS: 0,
    tReleaseS: over.tS ?? 0,
    tEffectS: 0,
    effectorId: 'e1',
    uasId: 'u1',
    shipIdx: 0,
    channel: 'kill',
    softShot: false,
    effectorType: 'interceptor',
    channelClass: 'kinetic',
    lateEffect: false,
    pk: 0.5,
    killDelta: 0,
    ...over,
  }
}

/** Jammer salvo: soft kill channel AND ew expenditure channel. */
function jamEvent(over: Partial<EngagementEvent>): EngagementEvent {
  return event({ softShot: true, effectorType: 'jammer', channelClass: 'ew', ...over })
}

function threatAtt(uasId: string, shipCount: number): AttritionReport['threats'][number] {
  return {
    uasId,
    shipCount,
    expectedKills: 0,
    expectedHardKills: 0,
    expectedSoftKills: 0,
    expectedLateKills: 0,
    expectedLateHardKills: 0,
    expectedLateSoftKills: 0,
    arrived: false,
    expectedLeakers: 0,
    expectedNoArrival: shipCount,
    leakProbability: 1,
    continueJamProb: 0,
    firstShotS: null,
    shotsFired: 0,
    deSalvos: 0,
    jamSalvos: 0,
    killedByEffectorId: null,
    killedBySoft: false,
  }
}

function reportOf(
  events: EngagementEvent[],
  threats: AttritionReport['threats'] = [],
): AttritionReport {
  return {
    threats,
    effectors: [],
    totals: {
      raidSize: threats.reduce((s, t) => s + t.shipCount, 0),
      expectedKills: 0,
      expectedHardKills: 0,
      expectedSoftKills: 0,
      expectedLateKills: 0,
      expectedLeakers: 0,
      expectedNoArrival: 0,
      reportedLeakers: null,
      shotsFired: events.filter((e) => e.channelClass === 'kinetic').length,
      deSalvos: events.filter((e) => e.channelClass === 'directed-energy').length,
      jamSalvos: events.filter((e) => e.channelClass === 'ew').length,
    },
    events,
  }
}

describe('effectorEngagementMode', () => {
  it('maps every researched guidance value', () => {
    expect(profileFor('lib-coyote')?.guidance).toBe('fc-uplink')
    expect(profileFor('lib-roadrunner')?.guidance).toBe('c2-cue')
    expect(profileFor('lib-merops')?.guidance).toBe('self')
    expect(profileFor('lib-smash')?.guidance).toBe('operator')

    expect(effectorEngagementMode('lib-coyote', 'interceptor')).toBe('semi-active')
    expect(effectorEngagementMode('lib-roadrunner', 'interceptor')).toBe('active')
    expect(effectorEngagementMode('lib-merops', 'interceptor')).toBe('active')
    expect(effectorEngagementMode('lib-smash', 'gun')).toBe('semi-active')
  })

  it('falls back by effector type when no profile exists', () => {
    expect(profileFor('lib-not-a-real-spec')).toBeNull()
    expect(effectorEngagementMode(null, 'interceptor')).toBe('active')
    expect(effectorEngagementMode(null, 'gun')).toBe('semi-active')
    expect(effectorEngagementMode(null, 'net')).toBe('semi-active')
    expect(effectorEngagementMode(null, 'jammer')).toBe('beam')
    expect(effectorEngagementMode(null, 'de')).toBe('beam')
    expect(effectorEngagementMode(null, 'hpm')).toBe('beam')
    expect(effectorEngagementMode('lib-not-a-real-spec', 'gun')).toBe('semi-active')
  })

  it('gives jammer, de, and hpm the beam treatment over any profile', () => {
    expect(effectorEngagementMode('lib-coyote', 'jammer')).toBe('beam')
    expect(effectorEngagementMode('lib-roadrunner', 'de')).toBe('beam')
    expect(effectorEngagementMode('lib-merops', 'hpm')).toBe('beam')
    expect(effectorEngagementMode('lib-smash', 'jammer')).toBe('beam')
    // The seeded pairings themselves: operator jammer, c2-cue HPM, self DE.
    expect(effectorEngagementMode('lib-modi', 'jammer')).toBe('beam')
    expect(effectorEngagementMode('lib-leonidas', 'hpm')).toBe('beam')
    expect(effectorEngagementMode('lib-phel', 'de')).toBe('beam')
  })

  it('draws semi-active when neither a profile nor a spec is known', () => {
    expect(effectorEngagementMode(null, undefined)).toBe('semi-active')
  })
})

/** WCAG relative luminance, for the phase color contrast check. */
function luminance(hex: string): number {
  const channel = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  }
  const r = channel(parseInt(hex.slice(1, 3), 16))
  const g = channel(parseInt(hex.slice(3, 5), 16))
  const b = channel(parseInt(hex.slice(5, 7), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

describe('PHASE_STYLE', () => {
  /** Every phase that draws a ring. 'undetected' takes the entity color. */
  const rungs = ['searching', 'tracked', 'identified', 'targeted', 'engaged', 'ghost'] as const

  it('gives every rung its own color', () => {
    const colors = rungs.map((p) => PHASE_STYLE[p].color)
    expect(new Set(colors).size).toBe(rungs.length)
    expect(PHASE_STYLE.undetected.color).toBeNull()
  })

  it('keeps HOSTILE on the shared danger token and names a defeated track', () => {
    expect(PHASE_STYLE.identified.color).toBe('#e46f62')
    expect(PHASE_STYLE.ghost.label).toBe('DEFEATED')
  })

  it('clears the 3:1 graphic contrast floor on every basemap background', () => {
    // --bg, .canvas-host.airspace and .canvas-host.sat in src/index.css.
    for (const bg of ['#16181a', '#131619', '#0e0f10']) {
      for (const rung of rungs) {
        expect(contrast(PHASE_STYLE[rung].color, bg)).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('keeps HOSTILE and ENGAGED distinct', () => {
    // 1.14:1 since the hostile red moved to the sheet's critical token; the board no
    // longer separates the two by ring, and the pill carries the word.
    expect(contrast(PHASE_STYLE.identified.color, PHASE_STYLE.engaged.color)).toBeGreaterThan(1.1)
  })
})

/** Group 4 fixed-wing target: size penalty 1.0 and no evasion penalty. */
const TARGET: SpecModel = {
  id: 'tst-uas',
  name: 'test uas',
  kind: 'uas',
  description: '',
  color: '#fff',
  builtin: false,
  uas: {
    group: 4,
    airframe: 'fixed-wing',
    cruiseSpeedMps: 40,
    maxSpeedMps: 60,
    enduranceMin: 60,
    altBandFt: [0, 5000],
    navMode: 'gps',
    emissionsNote: '',
  },
}

const SENSOR: SpecModel = {
  id: 'tst-radar',
  name: 'test radar',
  kind: 'sensor',
  description: '',
  color: '#fff',
  builtin: false,
  sensor: {
    sensorType: 'radar',
    role: 'surveillance',
    detectRangeM: 50000,
    classifyRangeM: null,
    sectorDeg: 360,
  },
}

function effectorModel(
  id: string,
  effectorType: NonNullable<SpecModel['effector']>['effectorType'],
  patch: Partial<NonNullable<SpecModel['effector']>> = {},
): SpecModel {
  return {
    id,
    name: id,
    kind: 'effector',
    description: '',
    color: '#fff',
    builtin: false,
    effector: { effectorType, minRangeM: 0, maxRangeM: 1000, engageTimeS: 0, ...patch },
  }
}

let seq = 0
function ent(kind: Entity['kind'], specId: string, pos: Vec2, extra?: Partial<Entity>): Entity {
  seq += 1
  return {
    id: `${kind}-${seq}`,
    name: `${kind}-${seq}`,
    kind,
    specId,
    pos,
    headingDeg: 0,
    color: null,
    notes: '',
    ...extra,
  }
}

function link(fromId: string, toId: string): Connection {
  seq += 1
  return { id: `con-${seq}`, fromId, toId, label: '' }
}

function flight(entityId: string, points: Vec2[], speedMps: number): FlightPath {
  seq += 1
  return { id: `path-${seq}`, entityId, points, speedMps, startDelayS: 0 }
}

describe('shot geometry and effector state', () => {
  /** Effector off the flight line so from and to cannot be confused. */
  function shotScenario(model: SpecModel): { scenario: Scenario; effId: string; uasId: string } {
    const scenario = emptyScenario()
    scenario.library = [...scenario.library, TARGET, model]
    const eff = ent('effector', model.id, { x: 100, y: -50 })
    const uas = ent('uas', TARGET.id, { x: 0, y: 0 })
    scenario.entities = [eff, uas]
    scenario.paths = [
      flight(
        uas.id,
        [
          { x: 0, y: 0 },
          { x: 1000, y: 0 },
        ],
        10,
      ),
    ]
    return { scenario, effId: eff.id, uasId: uas.id }
  }

  it('anchors the salvo at the effector and at the target ship position at effect time', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-int', 'interceptor'))
    const report = reportOf([
      event({ effectorId: effId, uasId, tS: 10, tEffectS: 20, killDelta: 0.3 }),
    ])
    const tl = buildTrackTimeline(scenario, report)
    const shots = shotsInFlightAt(tl, 15)
    expect(shots).toHaveLength(1)
    expect(shots[0].from).toEqual({ x: 100, y: -50 })
    // 10 m/s for 20 s along the path.
    expect(shots[0].to.x).toBeCloseTo(200, 6)
    expect(shots[0].to.y).toBeCloseTo(0, 6)
    expect(shots[0].mode).toBe('active')
    expect(shots[0].channel).toBe('kill')
  })

  it('runs progress from 0 at launch to 1 at effect and then drops the round', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-int', 'interceptor'))
    const report = reportOf([event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 })])
    const tl = buildTrackTimeline(scenario, report)
    expect(shotsInFlightAt(tl, 9.9)).toHaveLength(0)
    expect(shotsInFlightAt(tl, 10)[0].progress).toBeCloseTo(0, 9)
    expect(shotsInFlightAt(tl, 15)[0].progress).toBeCloseTo(0.5, 9)
    expect(shotsInFlightAt(tl, 19)[0].progress).toBeCloseTo(0.9, 9)
    expect(shotsInFlightAt(tl, 20)).toHaveLength(0)
  })

  it('keeps a zero-flight-time salvo at progress 1 for BEAM_DISPLAY_S', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-jam', 'jammer'))
    const report = reportOf([
      jamEvent({ effectorId: effId, uasId, tS: 10, tEffectS: 10, channel: 'jam' }),
    ])
    const tl = buildTrackTimeline(scenario, report)
    expect(shotsInFlightAt(tl, 10)[0].progress).toBe(1)
    expect(shotsInFlightAt(tl, 10)[0].mode).toBe('beam')
    expect(shotsInFlightAt(tl, 10.55)).toHaveLength(1)
    expect(shotsInFlightAt(tl, 10.7)).toHaveLength(0)
  })

  it('draws a round even after an earlier lethal effect on the same target', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-int', 'interceptor'))
    const report = reportOf(
      [
        event({ effectorId: effId, uasId, tS: 0, tEffectS: 5, killDelta: 0.99 }),
        event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 }),
      ],
      [threatAtt(uasId, 1)],
    )
    const tl = buildTrackTimeline(scenario, report)
    expect(deadTimeOf(report, uasId, 1)?.tS).toBe(5)
    expect(shotsInFlightAt(tl, 15)).toHaveLength(1)
  })

  it('reports an effector state only while one of its salvos is drawn', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-gun', 'gun'))
    const report = reportOf([event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 })])
    const tl = buildTrackTimeline(scenario, report)
    expect(effectorStatesAt(tl, 9.9).size).toBe(0)
    expect(effectorStatesAt(tl, 15).get(effId)).toBe('semi-active')
    expect(effectorStatesAt(tl, 20).size).toBe(0)
  })

  it('reads a spent magazine as depleted for the rest of the run', () => {
    const { scenario, effId, uasId } = shotScenario(
      effectorModel('tst-int', 'interceptor', { magazineSize: 2 }),
    )
    const report = reportOf([
      event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 }),
      event({ effectorId: effId, uasId, tS: 30, tEffectS: 40 }),
    ])
    const tl = buildTrackTimeline(scenario, report)
    // One round left and nothing in flight: still a plain idle glyph.
    expect(effectorStatesAt(tl, 25).size).toBe(0)
    // The last round is flying, so the guidance treatment still wins.
    expect(effectorStatesAt(tl, 35).get(effId)).toBe('active')
    expect(effectorStatesAt(tl, 40).get(effId)).toBe('depleted')
    expect(effectorStatesAt(tl, 1e6).get(effId)).toBe('depleted')
  })

  it('counts the magazine at assignment, the way the engine spends it', () => {
    const { scenario, effId, uasId } = shotScenario(
      effectorModel('tst-int', 'interceptor', { magazineSize: 1 }),
    )
    const report = reportOf([event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 })])
    const tl = buildTrackTimeline(scenario, report)
    expect(effectorStatesAt(tl, 9.9).size).toBe(0)
    expect(effectorStatesAt(tl, 20).get(effId)).toBe('depleted')
  })

  it('prepares before release, then keeps simultaneous committed late and missed rounds visible', () => {
    const { scenario, effId, uasId } = shotScenario(
      effectorModel('delay-int', 'interceptor', { magazineSize: 3 }),
    )
    const report = reportOf(
      [
        event({ effectorId: effId, uasId, tS: 1, tReleaseS: 3, tEffectS: 5, killDelta: 0.99 }),
        event({
          effectorId: effId,
          uasId,
          tS: 2,
          tReleaseS: 4,
          tEffectS: 8,
          pk: 0,
          killDelta: 0,
          lateEffect: true,
        }),
        event({
          effectorId: effId,
          uasId,
          tS: 2,
          tReleaseS: 6,
          tEffectS: 8,
          pk: 0,
          killDelta: 0,
          lateEffect: true,
        }),
      ],
      [threatAtt(uasId, 1)],
    )
    const tl = buildTrackTimeline(scenario, report)
    expect(shotsInFlightAt(tl, 2.9)).toHaveLength(0)
    expect(effectorStatesAt(tl, 2).get(effId)).toBe('preparing')
    expect(shotsInFlightAt(tl, 3)[0]).toMatchObject({ tS: 1, tReleaseS: 3, progress: 0 })
    expect(effectorStatesAt(tl, 4).get(effId)).toBe('active')
    const committed = shotsInFlightAt(tl, 7)
    expect(committed).toHaveLength(2)
    expect(committed.map((s) => s.progress)).toEqual([0.75, 0.5])
    expect(shotsInFlightAt(tl, 8)).toHaveLength(0)
    expect(effectorStatesAt(tl, 8).get(effId)).toBe('depleted')
  })

  it('never invents kinetic travel for a zero-flight interval', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('instant-int', 'interceptor'))
    const tl = buildTrackTimeline(
      scenario,
      reportOf([event({ effectorId: effId, uasId, tS: 10, tReleaseS: 15, tEffectS: 15 })]),
    )
    expect(effectorStatesAt(tl, 14).get(effId)).toBe('preparing')
    for (const t of [10, 14.9, 15, 15.1]) expect(shotsInFlightAt(tl, t)).toEqual([])
  })

  it.each(['jammer', 'de', 'hpm'] as const)(
    'starts %s beams at release with no travel progress',
    (type) => {
      const { scenario, effId, uasId } = shotScenario(effectorModel(`delay-${type}`, type))
      const ev = event({
        effectorId: effId,
        uasId,
        tS: 10,
        tReleaseS: 15,
        tEffectS: 17,
        effectorType: type,
        channelClass: type === 'jammer' ? 'ew' : 'directed-energy',
        softShot: type === 'jammer',
        channel: type === 'jammer' ? 'jam' : 'kill',
      })
      const tl = buildTrackTimeline(scenario, reportOf([ev]))
      expect(shotsInFlightAt(tl, 14.9)).toEqual([])
      expect(effectorStatesAt(tl, 14).get(effId)).toBe('preparing')
      expect(shotsInFlightAt(tl, 15)[0]).toMatchObject({ mode: 'beam', progress: 1 })
      expect(shotsInFlightAt(tl, 16)[0].progress).toBe(1)
      expect(shotsInFlightAt(tl, 17)).toEqual([])
      const instant = buildTrackTimeline(scenario, reportOf([{ ...ev, tEffectS: 15 }]))
      expect(shotsInFlightAt(instant, 14.9)).toEqual([])
      expect(shotsInFlightAt(instant, 15)[0].progress).toBe(1)
      expect(shotsInFlightAt(instant, 15 + BEAM_DISPLAY_S)).toEqual([])
    },
  )

  it('uses recorded beam channels when the captured effector spec is missing', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('missing-beam', 'de'))
    const tl = buildTrackTimeline(
      { ...scenario, library: [] },
      reportOf([
        event({
          effectorId: effId,
          uasId,
          tS: 10,
          tReleaseS: 15,
          tEffectS: 15,
          effectorType: 'de',
          channelClass: 'directed-energy',
        }),
      ]),
    )
    expect(shotsInFlightAt(tl, 14)).toEqual([])
    expect(shotsInFlightAt(tl, 15)[0]).toMatchObject({ mode: 'beam', progress: 1 })
    expect(effectorStatesAt(tl, 15).get(effId)).toBe('beam')
  })

  it('reconstructs legacy release only with the captured effector spec', () => {
    const { scenario, effId, uasId } = shotScenario(
      effectorModel('legacy-int', 'interceptor', { engageTimeS: 5 }),
    )
    const report = reportOf([
      event({ effectorId: effId, uasId, tS: 10, tReleaseS: undefined, tEffectS: 20 }),
    ])
    const tl = buildTrackTimeline(scenario, report)
    expect(shotsInFlightAt(tl, 14)).toEqual([])
    expect(shotsInFlightAt(tl, 15)[0]).toMatchObject({ tReleaseS: 15, progress: 0 })
    const missing = buildTrackTimeline({ ...scenario, library: [] }, report)
    expect(effectorStatesAt(missing, 15).get(effId)).toBe('timing-unavailable')
    expect(shotsInFlightAt(missing, 15)).toEqual([])
  })

  it('never depletes an unlimited magazine', () => {
    for (const type of ['jammer', 'de', 'hpm'] as const) {
      const { scenario, effId, uasId } = shotScenario(effectorModel(`tst-${type}`, type))
      const report = reportOf([
        jamEvent({ effectorId: effId, uasId, tS: 10, tEffectS: 10, channel: 'jam' }),
      ])
      const tl = buildTrackTimeline(scenario, report)
      expect(effectorStatesAt(tl, 10).get(effId)).toBe('beam')
      expect(effectorStatesAt(tl, 1e6).size).toBe(0)
    }
  })

  it('caches trialShotTimelineOf by report and scenario identity', () => {
    const { scenario, effId, uasId } = shotScenario(effectorModel('tst-cache', 'interceptor'))
    const report = reportOf([event({ effectorId: effId, uasId, tS: 10, tEffectS: 20 })])
    const first = trialShotTimelineOf(scenario, report)
    expect(trialShotTimelineOf(scenario, report)).toBe(first)
    expect(trialShotTimelineOf(scenario, { ...report })).not.toBe(first)
    expect(trialShotTimelineOf({ ...scenario }, report)).not.toBe(first)
  })
})

describe('against the engine', () => {
  /** Sensor and effector at the origin, one threat flying east through the envelope. */
  function runScenario(model: SpecModel, uasModel: SpecModel) {
    const scenario = emptyScenario()
    scenario.library = [...scenario.library, SENSOR, uasModel, model]
    const sensor = ent('sensor', SENSOR.id, { x: 0, y: 0 })
    const eff = ent('effector', model.id, { x: 0, y: 0 })
    const uas = ent('uas', uasModel.id, { x: -1210, y: 0 })
    scenario.entities = [sensor, eff, uas]
    scenario.connections = [link(sensor.id, eff.id)]
    scenario.paths = [
      flight(
        uas.id,
        [
          { x: -1210, y: 0 },
          { x: 3000, y: 0 },
        ],
        40,
      ),
    ]
    scenario.roe = 'free'
    const assessments = assessAllThreats(scenario)
    const report = resolveEngagements(scenario, assessments)
    return { scenario, assessments, report, uasId: uas.id, effId: eff.id }
  }

  it('leaves zero-flight kinetic engine shots undrawn while keeping beam dwells visible', () => {
    const { scenario, report } = runScenario(
      effectorModel('tst-int', 'interceptor', { pk: 0.5, salvoCooldownS: 2 }),
      TARGET,
    )
    const tl = buildTrackTimeline(scenario, report)
    const firstShot = report.events[0]
    expect(firstShot).toBeDefined()
    // No stated flyout speed: this kinetic effect has no modeled travel interval.
    expect(firstShot.tReleaseS).toBe(firstShot.tEffectS)
    expect(shotsInFlightAt(tl, firstShot.tS)).toHaveLength(0)

    const beamRun = runScenario(
      effectorModel('tst-jam', 'jammer', { pk: 0.5, salvoCooldownS: 2 }),
      TARGET,
    )
    const beamTl = buildTrackTimeline(beamRun.scenario, beamRun.report)
    const firstDwell = beamRun.report.events[0]
    expect(firstDwell).toBeDefined()
    expect(shotsInFlightAt(beamTl, firstDwell.tS)).toHaveLength(1)
    expect(effectorStatesAt(beamTl, firstDwell.tS).get(beamRun.effId)).toBe('beam')
  })
})
