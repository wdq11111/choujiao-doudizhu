import { mulberry32, shuffle } from './rng'
import { DEFAULT_RULES, validRules, type RuleSet } from './rules'

export type Rank = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17
export type Suit = 'S' | 'H' | 'C' | 'D' | 'X'
export type Seat = 'player' | 'farmerA' | 'farmerB'
export interface Card {
  id: string
  rank: Rank
  suit: Suit
}
export const order = (a: Card, b: Card) => a.rank - b.rank || a.id.charCodeAt(0) - b.id.charCodeAt(0)
export const point = (r: Rank) => (r <= 10 ? r : [10, 10, 10, 11, 12, 15, 20][r - 11])

export function deck(): Card[] {
  const cards: Card[] = []
  for (let r = 3; r <= 15; r++) {
    for (const suit of ['S', 'H', 'C', 'D'] as const)
      cards.push({ id: suit + r, rank: r as Rank, suit })
  }
  return [...cards, { id: 'BJ', suit: 'X', rank: 16 }, { id: 'RJ', suit: 'X', rank: 17 }]
}

export function deal(seed: number, rules: RuleSet = DEFAULT_RULES) {
  if (!Number.isSafeInteger(seed) || !validRules(rules)) throw Error('种子或规则无效')
  const cards = shuffle(deck(), mulberry32(seed))
  const bottom = rules.bottomCards ? cards.slice(-rules.bottomCards) : []
  const hands: Record<Seat, Card[]> = {
    player: cards.slice(0, 17).concat(bottom).sort(order),
    farmerA: cards.slice(17, 34).sort(order),
    farmerB: cards.slice(34, 54 - (rules.bottomCards || 3)).sort(order),
  }
  return { hands, bottom }
}
