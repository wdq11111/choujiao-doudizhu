import { piles, protectedRows, bombs, longestChain, sameType } from '../src/engine/ai'
import { canBeat } from '../src/engine/beat'
import { detectCombo, type HandType } from '../src/engine/combo'
import type { RoundState } from '../src/engine/round'
import { applyRunAction as step, type RunState } from '../src/engine/run'
import { jokers, type JokerId } from '../src/engine/jokers'
import { shopBot } from './runs'

export type Strategy = 'nobuy' | 'random' | 'greedy'
export function chooseV2(r: RoundState) {
  const hand = r.hands.player,
    rows = piles(hand),
    safe = protectedRows(rows),
    prev = r.lastPlay?.combo
  const adjacent = (above: number) => {
    if (r.rules.adjacentPair)
      for (let k = Math.max(4, above + 1); k <= 14; k++)
        if (safe[k].length && safe[k - 1].length) return [safe[k - 1][0], safe[k][0]]
  }
  if (!prev) {
    const chain = longestChain(safe, r.rules)
    if (chain) return chain
    const triple = safe.find((x) => x.length === 3)
    if (triple) {
      const side =
        safe.find((x) => x !== triple && x.length === 2) ?? safe.find((x) => x !== triple && x.length)
      return side ? triple.concat(side.slice(0, 2)) : triple
    }
    const pair = safe.find((x) => x.length === 2),
      alt = adjacent(0)
    if (alt && (!pair || alt[1].rank < pair[0].rank)) return alt
    // A leader holding nothing but bombs cannot pass.
    return pair ?? safe.find((x) => x.length) ?? bombs(rows)[0]
  }
  const same = sameType(safe, prev, r.rules, true)
  const alt = prev.type === 'pair' ? adjacent(prev.mainRank) : undefined
  if (alt && (!same || alt[1].rank < same[0].rank)) return alt
  if (same) return same
  if (hand.length <= 5 || Math.min(r.hands.farmerA.length, r.hands.farmerB.length) <= 2) {
    return bombs(rows).find((cards) => canBeat(prev, detectCombo(cards, r.rules, true)!)) ?? 'pass'
  }
  return 'pass' as const
}
export type Usage = Partial<Record<HandType, number>>
const quality: JokerId[] = [
  'J05',
  'J01',
  'J06',
  'J15',
  'J02',
  'J08',
  'J10',
  'J09',
  'J04',
  'J13',
  'J03',
  'J11',
  'J07',
  'J14',
  'J12',
]
function greedyShop(s: RunState, usage: Usage) {
  const shop = s.shop!
  const value = (id: JokerId) => quality.indexOf(id)
  const tier = (id: JokerId) => ['普通', '稀有', '传奇'].indexOf(jokers[id].rarity)
  for (let purchase = 0; purchase < 2; purchase++) {
    const worst = s.jokers.slice().sort((a, b) => value(b) - value(a))[0]
    const full = s.jokers.length === 5
    const choices = s.shop!.shelf.flatMap((id, index) =>
      id &&
      jokers[id].price <= s.money &&
      (!full || (value(id) < value(worst) && s.money - jokers[id].price >= 25))
        ? [{ id, index }]
        : [],
    )
    choices.sort((a, b) => tier(b.id) - tier(a.id) || value(a.id) - value(b.id))
    if (choices.length) {
      if (full) s = step(s, { type: 'sell', group: 'joker', index: s.jokers.indexOf(worst) })
      s = step(s, { type: 'buy', group: 'joker', index: choices[0].index })
    }
  }
  // Among books for hands actually played, buy the most frequently played available type.
  const most = Math.max(1, ...shop.items.map((x) => (x?.kind === 'book' ? (usage[x.type] ?? 0) : 0)))
  for (const [index, x] of shop.items.entries()) {
    if (x?.kind === 'book' && usage[x.type] === most && s.money >= 28) {
      s = step(s, { type: 'buy', group: 'item', index })
      s = step(s, { type: 'use', index: s.items.length - 1 })
      break
    }
  }
  return step(s, { type: 'leave' })
}
export function buy(s: RunState, policy: Strategy, rng: () => number, usage: Usage) {
  if (policy === 'nobuy') return step(s, { type: 'leave' })
  return policy === 'random' ? shopBot(s, rng) : greedyShop(s, usage)
}
