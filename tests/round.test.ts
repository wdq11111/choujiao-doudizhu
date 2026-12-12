import { it, expect } from 'vitest'
import { cards, combo, rules } from './helpers'
import { deal, type Seat, type Card } from '../src/engine/cards'
import { createRound, applyAction, type RoundState } from '../src/engine/round'
import { aiChoose } from '../src/engine/ai'
import { mulberry32 } from '../src/engine/rng'

const initial = createRound(123)
const start = applyAction(initial, { type: 'start' })
const ids = (h: Card[]) => h.map((c) => c.id)
const swap = (s: RoundState, n = 3) =>
  applyAction(s, { type: 'swap', ids: ids(s.hands.player.slice(0, n)) })
const pass = (s: RoundState) => applyAction(s, { type: 'pass', seat: s.turn })
const play = (s: RoundState, n = 1) =>
  applyAction(s, { type: 'play', seat: s.turn, ids: ids(s.hands[s.turn].slice(0, n)) })
it('mulberry32 known value', () => expect(mulberry32(1)()).toBe(0.6270739405881613))
it('deterministic', () => expect(deal(823)).toEqual(deal(823)))
it('distinct seeds', () => expect(deal(1)).not.toEqual(deal(2)))
it.each([3, 4])('deal with bottom %i', (bottomCards) => {
  const { hands, bottom } = deal(81, rules({ bottomCards }))
  expect(bottom).toHaveLength(bottomCards)
  expect(hands.player).toEqual(expect.arrayContaining(bottom))
  expect(Object.values(hands).map((h) => h.length)).toEqual([17 + bottomCards, 17, 20 - bottomCards])
  expect(new Set(ids(Object.values(hands).flat())).size).toBe(54)
})
it('swap conservation and immutability over 100 seeds', () => {
  for (let seed = 0; seed < 100; seed++) {
    const s = createRound(seed),
      t = swap(s),
      u = swap(t)
    expect(s).toEqual(createRound(seed))
    for (const v of [t, u]) {
      expect(Object.values(v.hands).map((h) => h.length)).toEqual([20, 17, 17])
      expect(new Set(ids(Object.values(v.hands).flat())).size).toBe(54)
    }
    expect([t.swapsLeft, u.swapsLeft]).toEqual([1, 0])
    expect(t.hands.player.filter((c) => !s.hands.player.includes(c))).toHaveLength(3)
    expect(t).toEqual(swap(s))
  }
})
it('zero swaps left', () => expect(() => swap(swap(swap(initial)))).toThrow())
it('too many cards', () => expect(() => swap(initial, 4)).toThrow())
it('swap none', () => expect(() => swap(initial, 0)).toThrow())
it('swap after start', () => expect(() => swap(start)).toThrow())
it('repeated start', () => expect(() => applyAction(start, { type: 'start' })).toThrow())
it('no play during prep', () => expect(() => play(initial)).toThrow())
it('no pass on lead', () => expect(() => pass(start)).toThrow())
it('wrong turn', () => expect(() => applyAction(start, { type: 'pass', seat: 'farmerB' })).toThrow())
it('duplicate ids', () =>
  expect(() =>
    applyAction(start, { type: 'play', seat: 'player', ids: Array(2).fill(start.hands.player[0].id) }),
  ).toThrow())
it('foreign card', () =>
  expect(() =>
    applyAction(start, { type: 'play', seat: 'player', ids: [start.hands.farmerB[0].id] }),
  ).toThrow())
it('two passes reset lastPlay', () => {
  const a = play(start),
    b = pass(a),
    p = pass(b)
  expect([a.turn, b.turn, p.turn]).toEqual(['farmerA', 'farmerB', 'player'])
  expect(p).toMatchObject({ passCount: 0, lastPlay: null })
  expect(() => pass(p)).toThrow()
})
function fixture(p: string, a: string, b: string): RoundState {
  return { ...start, hands: { player: cards(p), farmerA: cards(a), farmerB: cards(b) } }
}
it('farmer scores zero, farmer retakes lead after passes', () => {
  const s = play(fixture('38', '45', '67')),
    t = play(s)
  expect(t.score).toBe(s.score)
  expect(pass(pass(t)).turn).toBe('farmerA')
})
it('illegal lower rejected', () => expect(() => play(play(fixture('89', '34', '56')))).toThrow())
it('farmer first / exactly 300 passes', () => {
  const s = play(play({ ...fixture('36', '4', '78'), score: 292 }))
  expect(s).toMatchObject({ phase: 'over', winner: 'farmerA', passed: true, score: 300, spring: false })
  expect(() => pass(s)).toThrow()
})
it('player first yet misses target', () =>
  expect(play(fixture('3', '4', '5'))).toMatchObject({
    winner: 'player',
    passed: false,
    spring: true,
    score: 24,
  }))
it('spring applied to whole score once', () =>
  expect(play({ ...fixture('3', '4', '5'), score: 384 }).score).toBe(600))
it('target reached before empty hand does not end game', () =>
  expect(play(fixture('33334', '5', '6'), 4).phase).toBe('play'))
it('actual suppression and finishing after farmer plays', () => {
  const s = play(pass(play(play(fixture('33KK', '445', '67'), 2), 2)), 2)
  expect(s.log.at(-1)?.score?.total).toBe(240)
  expect(s.spring).toBe(false)
})

function choose(h: string, prev?: string, seat: Seat = 'player', remaining = 10) {
  const s: RoundState = {
    ...start,
    turn: 'farmerA',
    hands: { ...start.hands, farmerA: cards(h), player: start.hands.player.slice(0, remaining) },
    lastPlay: prev ? { seat, combo: combo(prev) } : null,
  }
  const move = aiChoose(s, 'farmerA')
  return move === 'pass'
    ? 'pass'
    : move
        .map((c) => '---3456789TJQKA2br'[c.rank])
        .sort()
        .join('')
}
it('cannot inspect player cards', () => {
  const s = play(start)
  const hidden = new Proxy(s.hands.player, {
    get(t, k) {
      if (k !== 'length') throw Error('peek')
      return t.length
    },
  })
  expect(aiChoose({ ...s, hands: { ...s.hands, player: hidden } }, 'farmerA')).toEqual(
    aiChoose(s, 'farmerA'),
  )
})
it('longest run', () => expect(choose('3344556789')).toBe('3456789'))
it('longest plane', () => expect(choose('33344455578')).toBe('333444555'))
it('longest pair straight', () => expect(choose('33445566K')).toBe('33445566'))
it('lead protects bomb', () => expect(choose('33334567')).toBe('4'))
it('lead only bombs', () => expect(choose('3333br')).toBe('3333'))
it('minimum pair', () => expect(choose('44556677', '33')).toBe('44'))
it('avoid teammate', () => expect(choose('445', '33', 'farmerB')).toBe('pass'))
it('go out over teammate', () => expect(choose('44', '33', 'farmerB')).toBe('44'))
it('no split', () => expect(choose('4444br', '3')).toBe('pass'))
it('urgent bomb', () => expect(choose('4444br', '3', 'player', 5)).toBe('4444'))
it('winning rocket', () => expect(choose('br', '3')).toBe('br'))
it('urgent and no matching single', () => expect(choose('37777br', '4', 'player', 5)).toBe('7777'))
it('normal before bomb', () => expect(choose('47777br', '3', 'player', 5)).toBe('4'))
it('straight response', () => expect(choose('456789', '34567')).toBe('45678'))
it('plane with pair response', () => expect(choose('5556668899K', '33344477TT')).toBe('5556668899'))
it('trio with single', () => expect(choose('555679', '3334')).toBe('5556'))
