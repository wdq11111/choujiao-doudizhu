import { it, expect } from 'vitest'
import { cards, rules, combo } from './helpers'
import { resolveSlots, roundRules, type JokerId } from '../src/engine/jokers'
import { scorePlay, springScore, type ScoreContext } from '../src/engine/score'
import { deal, deck } from '../src/engine/cards'
import { applyAction, createRound, playerCombo } from '../src/engine/round'
import { resolvePlay } from '../src/engine/wild'
import { detectCombo, naturalCombos } from '../src/engine/combo'
import { canBeat } from '../src/engine/beat'
import { aiChoose } from '../src/engine/ai'
import { bossOrder } from '../src/engine/boss'
import { applyRunAction, createRun } from '../src/engine/run'
const score = (ids: JokerId[], s: string, options: ScoreContext = {}) => {
  const slots = resolveSlots(ids, 21)
  return scorePlay(detectCombo(cards(s), roundRules(slots), true)!, { ...options, slots }).total
}
const cases: [JokerId[], string, ScoreContext, number][] = [
  [['J01'], '34567', {}, 340],
  [['J02'], 'KK', {}, 180],
  [['J03'], '33344', {}, 329],
  [['J04'], '34567', {}, 380],
  [['J05'], 'KK', { farmerPasses: 3 }, 150],
  [['J06'], 'KK', { suppression: true }, 240],
  [['J07'], '2222', {}, 1512],
  [['J08'], 'r', { finishing: true }, 100],
  [['J09'], 'KK', {}, 120],
  [['J09'], 'KK', { farmerPlays: 1 }, 60],
  [['J11'], '4567', {}, 208],
  [['J11'], 'JQKA2', {}, 332],
  [['J12'], '999934', {}, 721],
  [['J13'], '78', {}, 50],
  [['J15', 'J02'], 'KK', {}, 300],
  [['J15'], 'KK', {}, 60],
  [['J05', 'J07'], '2222', { farmerPasses: 3 }, 2160],
  [['J07', 'J05'], '2222', { farmerPasses: 3 }, 1836],
  [[], 'KK', { levels: { pair: 1 } }, 135],
  [[], '34567', { boss: 'duanlong' }, 55],
  [[], 'KK', { boss: 'danbao' }, 30],
  [[], '2222', { boss: 'yapao' }, 0],
  [['J02'], 'KK', { boss: 'danbao', suppression: true, finishing: true }, 240],
  [['J04'], '34567', { boss: 'duanlong', suppression: true, finishing: true }, 570],
]
for (const [j, s, c, t] of cases)
  it(j.join('+') + ' ' + (c.boss ?? '') + ' ' + s + ' = ' + t, () => expect(score(j, s, c)).toBe(t))
it('J09 spring 333 to 999', () => expect(springScore(333, resolveSlots(['J09'], 1))).toBe(999))
it('J10 21/17/16', () =>
  expect(
    Object.values(deal(1, roundRules(resolveSlots(['J10'], 1))).hands).map((h) => h.length),
  ).toEqual([21, 17, 16]))
it('J14 four swaps and four cards', () => {
  const s = createRound(1, roundRules(resolveSlots(['J14'], 1)))
  expect(s.swapsLeft).toBe(4)
  const swap = (n: number) =>
    applyAction(s, { type: 'swap', ids: s.hands.player.slice(0, n).map((c) => c.id) })
  expect(swap(4).swapsLeft).toBe(3)
  expect(() => swap(5)).toThrow()
})
it('J15 copies rules and param', () => {
  expect(roundRules(resolveSlots(['J15', 'J14'], 2)).swaps).toBe(6)
  expect(score(['J15', 'J06'], 'KK', { suppression: true })).toBe(240)
})
it('J05 pass counter increments twice, clears at end', () => {
  const start = applyAction(createRound(2), { type: 'start' })
  let r = { ...start, slots: resolveSlots(['J05'], 2), hands: { ...start.hands, player: cards('3KK') } }
  r = applyAction(r, { type: 'play', seat: 'player', ids: [r.hands.player[0].id] })
  r = applyAction(r, { type: 'pass', seat: 'farmerA' })
  r = applyAction(r, { type: 'pass', seat: 'farmerB' })
  expect(r.farmerPasses).toBe(2)
  r = applyAction(r, { type: 'play', seat: 'player', ids: r.hands.player.map((c) => c.id) })
  expect(r.farmerPasses).toBe(0)
  expect(r.log.at(-1)?.score?.total).toBe(240)
})
for (const [seal, t] of [
  ['red', 150],
  ['jade', 110],
] as const)
  it(seal + ' HK SK = ' + t, () => {
    const kings = deck().filter((c) => ['H13', 'S13'].includes(c.id))
    expect(scorePlay(detectCombo(kings)!, { seals: { H13: seal } }).total).toBe(t)
  })
it('gold immediate and not during prep', () => {
  const s = applyRunAction(createRun(1), { type: 'enter' })
  const id = s.round!.hands.player[0].id
  const r = applyRunAction(
    { ...s, round: { ...s.round!, seals: { [id]: 'gold' } } },
    { type: 'round', action: { type: 'start' } },
  )
  expect(r.money).toBe(4)
  expect(
    applyRunAction(r, { type: 'round', action: { type: 'play', seat: 'player', ids: [id] } }).money,
  ).toBe(6)
})
it('wild + 33 forms triple 3', () => {
  const c = resolvePlay(cards('33K'), rules(), { seals: { C13: 'wild', S13: 'wild' } })!
  expect(c).toMatchObject({ type: 'trio', mainRank: 3 })
  expect(scorePlay(c).total).toBe(87)
})
it('wild picks highest score even over natural rank', () => {
  const c = resolvePlay(cards('3'), rules(), { seals: { S3: 'wild' } })!
  expect(c.mainRank).toBe(15)
  expect(c.cards[0].id).toBe('S3')
})
it('wild never becomes joker', () =>
  expect(resolvePlay(cards('3b'), rules(), { seals: { S3: 'wild' } })).toBeNull())
it('wild considers score after upgrades', () => {
  const c = resolvePlay(cards('4443'), rules(), { seals: { S3: 'wild' }, levels: { trio1: 10 } })!
  expect(c.type).toBe('trio1')
})
it('wild uses legal interpretation against previous', () => {
  const c = resolvePlay(
    cards('4443'),
    rules(),
    { seals: { S3: 'wild' }, levels: { trio1: 10 } },
    combo('3333'),
  )!
  expect(c.type).toBe('bomb')
})
it('two-wild choices equal exhaustive scoring for varied wings and chains', () => {
  for (const t of [
    '33',
    '334',
    '34567',
    '33344478',
    '3334447788',
    '77773344',
    '333444555666',
    'AAKKQQ',
    '333555777888999',
  ]) {
    const h = cards(t),
      ctx: ScoreContext = {
        slots: resolveSlots(['J01', 'J04', 'J03'], 1),
        seals: { [h[0].id]: 'wild', [h[1].id]: 'wild' },
      }
    let best = -1
    for (let a = 3; a <= 15; a++)
      for (let b = 3; b <= 15; b++) {
        const variant = h.map((c, i) =>
          i < 2 ? { ...c, rank: (i === 0 ? a : b) as typeof c.rank } : c,
        )
        for (const c of naturalCombos(variant, rules(), true))
          best = Math.max(best, scorePlay(c, ctx).total)
      }
    const got = resolvePlay(h, rules(), ctx)
    expect(got ? scorePlay(got, ctx).total : -1, t).toBe(best)
  }
})
it('farmers do not trigger seals', () => {
  const r = applyAction(createRound(3), { type: 'start' })
  r.turn = 'farmerA'
  r.hands.farmerA = cards('33K')
  r.seals = { S13: 'wild', S3: 'gold', H3: 'red' }
  expect(() => applyAction(r, { type: 'play', seat: 'farmerA', ids: ['S3', 'H3', 'S13'] })).toThrow()
  expect(applyAction(r, { type: 'play', seat: 'farmerA', ids: ['S3', 'H3'] })).toMatchObject({
    goldEarned: 0,
    score: 0,
  })
})
it('white board 17/17/17, no bottom despite J10', () => {
  const d = deal(10, roundRules(resolveSlots(['J10'], 10), 'baiban'))
  expect(d.bottom).toEqual([])
  expect(Object.values(d.hands).map((v) => v.length)).toEqual([17, 17, 17])
  expect(
    new Set(
      Object.values(d.hands)
        .flat()
        .map((c) => c.id),
    ).size,
  ).toBe(51)
})
it('jinhuan overrides J14', () => {
  const s = createRound(77, roundRules(resolveSlots(['J14'], 2), 'jinhuan'))
  expect(() => applyAction(s, { type: 'swap', ids: [s.hands.player[0].id] })).toThrow()
})
it('silent bomb still beats', () => expect(canBeat(combo('3333'), combo('2222'))).toBe(true))
it('gaoshou bomb threshold and B always yields to A', () => {
  const s = createRound(3)
  s.boss = 'gaoshou'
  s.hands.player = s.hands.player.slice(0, 10)
  s.hands.farmerA = cards('33334')
  s.lastPlay = { seat: 'player', combo: combo('AA') }
  expect(aiChoose(s, 'farmerA')).toHaveLength(4)
  s.hands.farmerB = cards('KK')
  s.lastPlay = { seat: 'farmerA', combo: combo('33') }
  expect(aiChoose(s, 'farmerB')).toBe('pass')
})
it('boss bag reproducible without early repeat', () => {
  for (let i = 0; i < 100; i++) {
    const b = bossOrder(i)
    expect(new Set(b.slice(0, 6)).size).toBe(6)
    expect(b[6]).not.toBe(b[7])
    expect(b).toEqual(bossOrder(i))
  }
})
