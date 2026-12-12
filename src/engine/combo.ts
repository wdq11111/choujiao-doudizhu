import { order, type Card, type Rank } from './cards'
import { DEFAULT_RULES, type RuleSet } from './rules'
import { scorePlay } from './score'

export type HandType =
  | 'single'
  | 'pair'
  | 'trio'
  | 'trio1'
  | 'trio2'
  | 'straight'
  | 'pairStraight'
  | 'plane'
  | 'plane1'
  | 'plane2'
  | 'four2'
  | 'four22'
  | 'bomb'
  | 'rocket'
export interface Combo {
  type: HandType
  mainRank: Rank
  length: number
  cards: Card[]
}

export function naturalCombos(
  input: readonly Card[],
  rules: RuleSet = DEFAULT_RULES,
  forPlayer = true,
): Combo[] {
  const n = input.length
  if (!n || new Set(input.map((c) => c.id)).size !== n) return []
  const cards = input.slice().sort(order)
  const counts = new Map<Rank, number>()
  for (const c of cards) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1)
  const ranks = [...counts.keys()]
  if (ranks.some((r) => counts.get(r)! > (r >= 16 ? 1 : 4))) return []
  const high = ranks[ranks.length - 1]
  const group = (size: number) => ranks.filter((r) => counts.get(r) === size)
  const matches: Combo[] = []
  const add = (type: HandType, mainRank = high) => matches.push({ type, mainRank, length: n, cards })
  if (ranks.length === 1) add((['single', 'pair', 'trio', 'bomb'] as const)[n - 1])
  if (n === 2 && high === 17 && ranks[0] === 16) add('rocket')
  if (n === 2 && forPlayer && rules.adjacentPair && high <= 14 && high - ranks[0] === 1) add('pair')
  const threes = group(3),
    fours = group(4),
    pairs = group(2)
  if (threes.length && n === 4) add('trio1', threes[0])
  if (threes.length && n === 5 && pairs.length) add('trio2', threes[0])
  if (fours.length && (n === 6 || (n === 8 && pairs.length === 2))) {
    add(forPlayer && rules.fourTwoIsBomb ? 'bomb' : n === 6 ? 'four2' : 'four22', fours[0])
  }
  if (high <= (rules.straightAllows2 ? 15 : 14) && high - ranks[0] + 1 === ranks.length) {
    if (n >= rules.minStraight && n === ranks.length) add('straight')
    if (pairs.length >= 3 && pairs.length === ranks.length) add('pairStraight')
  }
  // Each candidate body occupies all three cards of each core rank.
  for (const [type, width] of [
    ['plane', 3],
    ['plane1', 4],
    ['plane2', 5],
  ] as const) {
    const groups = n / width
    if (!Number.isInteger(groups) || groups < 2 || threes.length < groups) continue
    if (type === 'plane2' && pairs.length !== groups) continue
    for (let i = groups - 1; i < threes.length; i++) {
      if (threes[i] <= 14 && threes[i] - threes[i - groups + 1] === groups - 1) add(type, threes[i])
    }
  }
  return matches
}
export function detectCombo(
  input: readonly Card[],
  rules: RuleSet = DEFAULT_RULES,
  forPlayer = true,
): Combo | null {
  const matches = naturalCombos(input, rules, forPlayer)
  if (matches.length <= 1) return matches[0] ?? null
  return matches.sort((a, b) => scorePlay(b).total - scorePlay(a).total || b.mainRank - a.mainRank)[0]
}
