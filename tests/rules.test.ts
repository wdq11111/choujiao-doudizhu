import { it, expect, describe } from 'vitest'
import { cards, rules, combo } from './helpers'
import { detectCombo, type HandType } from '../src/engine/combo'
import { canBeat } from '../src/engine/beat'
import { scorePlay, springScore } from '../src/engine/score'
import { point, deck } from '../src/engine/cards'
const fixtures: Record<HandType, [string, number, string]> = {
  single: ['A', 14, '33'],
  pair: ['22', 15, '78'],
  trio: ['555', 5, '554'],
  trio1: ['333K', 3, '3333'],
  trio2: ['33344', 3, '33345'],
  straight: ['34567', 7, '3456'],
  pairStraight: ['334455', 5, '334466'],
  plane: ['333444', 4, '333555'],
  plane1: ['33344489', 4, '33344459T'],
  plane2: ['3334448899', 4, '333444889T'],
  four2: ['999934', 9, '99993'],
  four22: ['99993344', 9, '99993345'],
  bomb: ['QQQQ', 12, 'QQQK'],
  rocket: ['br', 17, '2r'],
}
describe('14 types', () => {
  for (const [type, [ok, rank, bad]] of Object.entries(fixtures)) {
    it(type + ' positive', () =>
      expect(combo(ok)).toMatchObject({ type, mainRank: rank, length: ok.length }),
    )
    it(type + ' negative', () => expect(combo(bad)?.type).not.toBe(type))
  }
})
it.each(['3456', 'TJQK2', 'JQKA2', '23456', 'QKA2b', 'TJQKb', '3456r', '34557'])(
  '%s not straight',
  (s) => expect(combo(s)).toBeNull(),
)
it('duplicate physical card', () => expect(detectCombo([...cards('3'), ...cards('3')])).toBeNull())
it('plane highest score', () => expect(combo('333444555666').type).toBe('plane'))
it('singles may repeat', () => expect(combo('33344488').type).toBe('plane1'))
it('no fourth card as own wing', () => expect(combo('33334445')).toBeNull())
it('two distinct pairs required', () => expect(combo('44445555')).toBeNull())
it('no plane through two', () =>
  expect(detectCombo(cards('AAA222'), rules({ straightAllows2: true }))).toBeNull())
for (const who of [true, false]) {
  it('minStraight 4 ' + who, () =>
    expect(detectCombo(cards('4567'), rules({ minStraight: 4 }), who)?.type).toBe('straight'),
  )
  it('minStraight excludes three ' + who, () =>
    expect(detectCombo(cards('456'), rules({ minStraight: 4 }), who)).toBeNull(),
  )
  it('straight through two ' + who, () =>
    expect(detectCombo(cards('JQKA2'), rules({ straightAllows2: true }), who)?.type).toBe('straight'),
  )
  it('pairs through two ' + who, () =>
    expect(detectCombo(cards('KKAA22'), rules({ straightAllows2: true }), who)?.type).toBe(
      'pairStraight',
    ),
  )
  it('never through joker ' + who, () =>
    expect(detectCombo(cards('QKA2b'), rules({ straightAllows2: true }), who)).toBeNull(),
  )
  it('adjacentPair ' + who, () =>
    expect(detectCombo(cards('78'), rules({ adjacentPair: true }), who)?.type).toBe(
      who ? 'pair' : undefined,
    ),
  )
  for (const s of ['999934', '99993344'])
    it('four as bomb ' + s + ' ' + who, () => {
      const c = detectCombo(cards(s), rules({ fourTwoIsBomb: true }), who)!
      expect(c.type).toBe(who ? 'bomb' : s.length === 6 ? 'four2' : 'four22')
      expect(canBeat(combo('KKKQQ'), c)).toBe(who)
      if (who) expect(scorePlay(c).mult).toBe(7)
    })
}
it('adjacentPair high rank', () =>
  expect(detectCombo(cards('78'), rules({ adjacentPair: true }))?.mainRank).toBe(8))
it('adjacentPair excludes two', () =>
  expect(detectCombo(cards('A2'), rules({ adjacentPair: true }))).toBeNull())
it.each([
  ['33', '44', true],
  ['33', '33', false],
  ['34567', '456789', false],
  ['34567', '6666', true],
  ['3333', '4444', true],
  ['AAAA', '3333', false],
  ['2222', 'br', true],
  ['br', '2222', false],
  ['3333', 'AA', false],
  ['33344', '44433', true],
  ['33344456', '44455533', true],
  ['33344', '45678', false],
] as const)('beat %s with %s', (a, b, yes) => expect(canBeat(combo(a), combo(b))).toBe(yes))
it('lead', () => expect(canBeat(null, combo('3'))).toBe(true))
it.each([
  ['KK', false, false, 60],
  ['KK', true, false, 120],
  ['34567', false, false, 220],
  ['3456789', false, false, 368],
  ['br', false, true, 2160],
  ['33344', false, false, 188],
  ['333444555', false, false, 666],
  ['333444555678', false, false, 852],
  ['333444555667788', false, false, 978],
  ['33445566', false, false, 364],
  ['333344', false, false, 350],
  ['33334455', false, false, 400],
  ['3333', true, true, 1296],
] as const)('score %s suppression=%s finishing=%s = %i', (s, suppression, finishing, total) => {
  expect(scorePlay(combo(s), { suppression, finishing }).total).toBe(total)
})
it('spring 400 to 600', () => expect(springScore(400)).toBe(600))
it('spring rounds down', () => expect(springScore(401)).toBe(601))
it('short straight has no penalty', () =>
  expect(scorePlay(detectCombo(cards('4567'), rules({ minStraight: 4 }))!).total).toBe(208))
it('points', () =>
  expect([...new Set(deck().map((c) => c.rank))].map(point)).toEqual([
    3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11, 12, 15, 20,
  ]))
it('ordered hooks, suppression before hooks, floor after finishing', () => {
  const s = scorePlay(combo('KK'), {
    suppression: true,
    finishing: true,
    hooks: [
      (_, steps) => steps.push({ source: 'x', xMult: 1.11 }),
      (_, steps) => steps.push({ source: '+', addMult: 1 }),
    ],
  })
  expect(s.steps.map((v) => v.source)).toEqual(['牌型', '点数', '压制', 'x', '+', '收官'])
  expect(s.total).toBe(326)
})
