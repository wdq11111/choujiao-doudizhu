import { order, type Card, type Seat } from './cards'
import type { RuleSet } from './rules'
import { detectCombo, type Combo, type HandType } from './combo'
import { canBeat } from './beat'
import type { RoundState } from './round'

type Farmer = Exclude<Seat, 'player'>
export function piles(hand: Card[]) {
  const rows: Card[][] = Array.from({ length: 18 }, () => [])
  for (const c of hand.slice().sort(order)) rows[c.rank].push(c)
  return rows
}
export function bombs(rows: Card[][]) {
  const res = rows.filter((row) => row.length === 4)
  if (rows[16].length && rows[17].length) res.push([...rows[16], ...rows[17]])
  return res
}
export function protectedRows(rows: Card[][]) {
  const rocket = rows[16].length && rows[17].length
  return rows.map((r, i) => (r.length === 4 || (i >= 16 && rocket) ? [] : r))
}

// Enumerate bodies by rank and attachments by multiplicity, without suit permutations.
function* wings(rows: Card[][], start: number, left: number, pairs: boolean): Generator<Card[]> {
  if (!left) {
    yield []
    return
  }
  for (let r = start; r < rows.length; r++) {
    const max = pairs ? (rows[r].length >= 2 ? 1 : 0) : Math.min(rows[r].length, left)
    for (let count = max; count > 0; count--) {
      for (const rest of wings(rows, r + 1, left - count, pairs))
        yield rows[r].slice(0, count * (pairs ? 2 : 1)).concat(rest)
    }
  }
}
const formats: Record<HandType, [number, number, number]> = {
  // body cards per rank, number of single attachments, number of pair attachments
  single: [1, 0, 0],
  pair: [2, 0, 0],
  trio: [3, 0, 0],
  trio1: [3, 1, 0],
  trio2: [3, 0, 1],
  straight: [1, 0, 0],
  pairStraight: [2, 0, 0],
  plane: [3, 0, 0],
  plane1: [3, 1, 0],
  plane2: [3, 0, 1],
  four2: [4, 2, 0],
  four22: [4, 0, 2],
  bomb: [4, 0, 0],
  rocket: [0, 0, 0],
}
export function sameType(rows: Card[][], prev: Combo, rules: RuleSet, player: boolean) {
  if (prev.type === 'rocket' || prev.type === 'bomb') return null
  const [size, singles, pairs] = formats[prev.type]
  const groups = prev.length / (size + singles + 2 * pairs)
  for (let high = prev.mainRank + 1; high <= 17; high++) {
    const start = high - groups + 1
    const body = rows.slice(start, high + 1).flatMap((r) => r.slice(0, size))
    if (body.length !== size * groups) continue
    const free = rows.map((r, i) => (i >= start && i <= high ? [] : r))
    for (const extra of wings(free, 3, (singles + pairs) * groups, !!pairs)) {
      const cards = body.concat(extra)
      const c = detectCombo(cards, rules, player)
      if (c && c.type === prev.type && canBeat(prev, c)) return cards
    }
  }
  return null
}
export function longestChain(rows: Card[][], rules: RuleSet) {
  let best: Card[] = []
  for (const [size, min, end] of [
    [1, rules.minStraight, rules.straightAllows2 ? 15 : 14],
    [2, 3, rules.straightAllows2 ? 15 : 14],
    [3, 2, 14],
  ]) {
    let run: Card[] = []
    for (let i = 3; i <= end; i++) {
      if (rows[i].length < size) {
        run = []
        continue
      }
      run = run.concat(rows[i].slice(0, size))
      if (
        run.length >= min * size &&
        (run.length > best.length || (run.length === best.length && i < best[best.length - 1].rank))
      )
        best = run
    }
  }
  return best.length ? best : undefined
}

export function aiChoose(state: RoundState, seat: Farmer): Card[] | 'pass' {
  const hand = state.hands[seat],
    prev = state.lastPlay?.combo,
    rules = state.rules
  const rows = piles(hand),
    safe = protectedRows(rows)
  if (!prev)
    return (
      longestChain(safe, rules) ?? safe.find((r) => r.length)?.slice(0, 2) ?? bombs(rows)[0] ?? 'pass'
    )
  const all = detectCombo(hand, rules, false)
  const wins = all && canBeat(prev, all)
  const expert = state.boss === 'gaoshou'
  if (expert && seat === 'farmerB' && state.lastPlay!.seat === 'farmerA') return 'pass'
  if (state.lastPlay!.seat !== 'player') return wins ? hand.slice() : 'pass'
  const same = sameType(safe, prev, rules, false)
  if (same) return same
  if (state.hands.player.length <= (expert ? 10 : 5) || wins) {
    for (const cards of bombs(rows)) {
      const c = detectCombo(cards, rules, false)!
      if (canBeat(prev, c)) return cards
    }
  }
  return 'pass'
}

// Benchmark policy prefers natural matches and may split bombs for small cards.
export function botChoose(state: RoundState): Card[] | 'pass' {
  const hand = state.hands.player,
    prev = state.lastPlay?.combo
  if (!prev) return [hand[0]]
  const rows = piles(hand)
  return (
    sameType(rows, prev, state.rules, true) ??
    bombs(rows).find((cards) => canBeat(prev, detectCombo(cards, state.rules, true)!)) ??
    'pass'
  )
}
