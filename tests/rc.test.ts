import {order} from '../src/engine/cards'
import { it, expect } from 'vitest'
import { combo, cards } from './helpers'
import { scorePlay } from '../src/engine/score'
import { createRun } from '../src/engine/run'
import { createRound } from '../src/engine/round'
import { stageTarget, blinds } from '../src/engine/economy'
import { chooseV2 } from '../scripts/player-v2'
import { present, timeline } from '../src/ui/presentation'
import { proof } from '../scripts/proof'
import { cues } from '../src/ui/audio'
import { resolveSlots } from '../src/engine/jokers'
it.each([
  ['KK', 30],
  ['r', 12],
] as const)('单薄 %s = %i', (s, v) => {
  const result = scorePlay(combo(s), { boss: 'danbao' })
  expect(result.total).toBe(v)
  expect(result.steps.at(-1)).toEqual({ source: '单薄', xMult: 0.5 })
})
it('单薄在压制和收官之后', () => {
  const result = scorePlay(combo('KK'), { boss: 'danbao', suppression: true, finishing: true })
  expect(result.steps.slice(-3).map((x) => x.source)).toEqual(['压制', '收官', '单薄'])
  expect(result.total).toBe(120)
})
it('same 24 stages at 1x, 2x and skip', () => {
  const won = proof(425)
  const replay = (speed: 0 | 1 | 2) => {
    let s = createRun(425),
      frames = 0
    for (const a of won.actions) {
      const e = present(s, a, speed)
      s = e.state
      frames += e.frames.length
      const f = e.frames.at(-1)
      if (f) expect([f.chips, f.mult]).toEqual([e.play?.score?.chips, e.play?.score?.mult])
    }
    expect(frames > 0).toBe(speed !== 0)
    return s
  }
  expect(won.phase).toBe('won')
  expect(replay(1)).toEqual(replay(0))
  expect(replay(2)).toEqual(won)
})
it('original and copied joker fire separately', () => {
  const slots = resolveSlots(['J02', 'J15'], 1)
  const { steps } = scorePlay(combo('KK'), { slots })
  expect(
    timeline(steps, slots)
      .slice(-2)
      .map((x) => x.hit),
  ).toEqual([[0], [1]])
})
it('RC live 24 targets', () => {
  expect(Array.from({ length: 8 }, (_, i) => blinds.map((b) => stageTarget(i + 1, b)))).toEqual([
    [300, 500, 820],
    [850, 1050, 1100],
    [1350, 1600, 1650],
    [2050, 2250, 2300],
    [2500, 2700, 2750],
    [2850, 3100, 3250],
    [3450, 3650, 3700],
    [3900, 4100, 4200],
  ])
})
it('seven distinct sounds', () =>
  expect(new Set(Object.values(cues).map((c) => JSON.stringify(c))).size).toBe(7))
it.each([
  ['3334456789', 'straight'],
  ['333448', 'trio2'],
  ['34556', 'pair'],
  ['333345br', 'single'],
])('v2 lead %s', (s, t) => {
  const r = createRound(1)
  r.hands.player = cards(s)
  const v = chooseV2(r)
  expect(v !== 'pass' && v.length).toBe(
    ({ straight: 7, trio2: 5, pair: 2, single: 1 } as Record<string, number>)[t],
  )
})
it.each([
  ['333345', 3, false],
  ['333345', 2, true],
  ['33334', 6, true],
  ['4444br', 6, false],
])('v2 bomb threshold %s farmer=%i', (hand, farm, play) => {
  const r = createRound(1)
  r.hands.player = cards(hand)
  r.hands.farmerA = cards('345678'.slice(0, farm))
  r.lastPlay = { seat: 'farmerA', combo: combo('A') }
  const move = chooseV2(r)
  expect(move !== 'pass').toBe(play)
  if (move !== 'pass') expect(move.length).toBe(4)
})
it('smallest winning same type before bomb', () => {
  const r = createRound(7)
  r.hands.player = cards('3333557799')
  r.hands.farmerB = cards('5')
  r.lastPlay = { seat: 'farmerB', combo: combo('66') }
  expect(chooseV2(r)).toEqual(cards('77').sort(order))
})
