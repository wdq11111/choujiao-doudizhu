import { jokerIds, jokers, type JokerId, type Rarity } from './jokers'
import { drawItem, type Item } from './consumables'
import { hashSeed } from './hash'
import { mulberry32 } from './rng'
import type { Blind } from './economy'
export type Shop = { shelf: (JokerId | null)[]; items: (Item | null)[]; rerolls: number }
export function shopSeed(runSeed: number, ante: number, blind: Blind, count: number) {
  return hashSeed(`${runSeed}-shop-${ante}-${blind}-${count}`)
}
export function makeShop(
  seed: number,
  ante: number,
  blind: Blind,
  owned: JokerId[],
  previous?: Shop,
): Shop {
  const rerolls = previous ? previous.rerolls + 1 : 0
  const rng = mulberry32(shopSeed(seed, ante, blind, rerolls))
  const shelf: JokerId[] = []
  const tiers: Rarity[] = ['普通', '稀有', '传奇']
  for (let i = 0; i < 2; i++) {
    const u = rng()
    let tier = u < 0.7 ? 0 : u < 0.95 ? 1 : 2
    const free = jokerIds.filter((id) => !owned.includes(id) && !shelf.includes(id))
    while (tier > 0 && !free.some((id) => jokers[id].rarity === tiers[tier])) tier--
    const pool = free.filter((id) => jokers[id].rarity === tiers[tier])
    if (!pool.length) throw Error('货架无可选丑角')
    shelf.push(pool[Math.floor(rng() * pool.length)])
  }
  return { shelf, rerolls, items: previous ? previous.items.slice() : [drawItem(rng), drawItem(rng)] }
}
export const rerollPrice = (shop: Shop) => 5 + shop.rerolls
