import { type Card, type Rank, point } from './cards'
import type { RuleSet } from './rules'
import { naturalCombos, type Combo } from './combo'
import { canBeat } from './beat'
import { scorePlay, type ScoreContext } from './score'

// Enumerate legal bodies, never 13^wild assignments. For a fixed body the
// only rank-dependent wing rewards are point chips and the J01 per-card bonus.
// Highest-value legal attachments therefore maximize that body's score.
export function resolvePlay(
  cards: readonly Card[],
  rules: RuleSet,
  ctx: ScoreContext = {},
  prev: Combo | null = null,
): Combo | null {
  const wild = cards.filter((c) => ctx.seals?.[c.id] === 'wild')
  let best: Combo | null = null,
    score = -1,
    playable = false
  function consider(assigned: readonly Card[]) {
    for (const c of naturalCombos(assigned, rules, true)) {
      const legal = canBeat(prev, c)
      if (playable && !legal) continue
      const n = scorePlay(c, ctx).total
      if (!best || (legal && !playable) || n > score || (n === score && c.mainRank > best.mainRank)) {
        best = c
        score = n
        playable = legal
      }
    }
  }
  if (!wild.length) {
    const choices = naturalCombos(cards, rules, true)
    if (choices.length <= 1) return choices[0] ?? null
    consider(cards)
    return best
  }
  const fixed = cards.filter((c) => ctx.seals?.[c.id] !== 'wild')
  const count: number[] = Array(18).fill(0)
  for (const c of fixed) count[c.rank]++
  const n = cards.length
  const bonus = 6 * (ctx.slots?.filter((s) => s.effect === 'J01').length ?? 0)
  const value = (r: number) => point(r as Rank) + (r <= 9 ? bonus : 0)
  const ranked = Array.from({ length: 13 }, (_, i) => i + 3).sort(
    (a, b) => value(b) - value(a) || b - a,
  )
  function fill(start: number, width: number, size: number, wing: 0 | 1 | 2 = 0) {
    const end = start + width - 1
    const assigned: number[] = []
    const inside = (r: number) => r >= start && r <= end
    for (let r = start; r <= end; r++) {
      if (count[r] > size) return
      for (let k = count[r]; k < size; k++) assigned.push(r)
    }
    if (assigned.length > wild.length) return
    for (let r = 3; r <= 17; r++) {
      if (!count[r] || inside(r)) continue
      if (!wing) return
      if (wing === 2) {
        if (count[r] > 2 || r > 15) return
        if (count[r] === 1) assigned.push(r)
      }
    }
    if (wing)
      for (const r of ranked) {
        if (inside(r) || assigned.length >= wild.length) continue
        if (wing === 2) {
          if (!count[r] && assigned.length + 2 <= wild.length) assigned.push(r, r)
        } else for (let k = count[r]; k < 4 && assigned.length < wild.length; k++) assigned.push(r)
      }
    if (assigned.length === wild.length)
      consider(fixed.concat(wild.map((c, i) => ({ ...c, rank: assigned[i] as Rank }))))
  }
  const chainEnd = rules.straightAllows2 ? 15 : 14
  for (let low = 3; low <= 15; low++) {
    if (n <= 4) fill(low, 1, n)
    if (n === 2 && rules.adjacentPair && low < 14) fill(low, 2, 1)
    if (n === 4 || n === 5) fill(low, 1, 3, n === 4 ? 1 : 2)
    if (n === 6 || n === 8) fill(low, 1, 4, n === 6 ? 1 : 2)
    if (n >= rules.minStraight && low + n - 1 <= chainEnd) fill(low, n, 1)
    if (n >= 6 && n % 2 === 0 && low + n / 2 - 1 <= chainEnd) fill(low, n / 2, 2)
    for (const wing of [0, 1, 2] as const) {
      const groups = n / (3 + wing)
      if (Number.isInteger(groups) && groups >= 2 && low + groups - 1 <= 14) fill(low, groups, 3, wing)
    }
  }
  return best
}
