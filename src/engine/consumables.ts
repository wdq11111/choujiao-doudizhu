import type { HandType } from './combo'
export const upgrades: Record<HandType, [number, number]> = {
  single: [10, 1],
  pair: [15, 1],
  trio: [20, 1],
  trio1: [20, 1],
  trio2: [25, 1],
  straight: [25, 1],
  pairStraight: [25, 2],
  plane: [30, 2],
  plane1: [30, 2],
  plane2: [30, 2],
  four2: [30, 2],
  four22: [30, 2],
  bomb: [40, 2],
  rocket: [50, 2],
}
export const seals = ['gold', 'red', 'jade', 'wild'] as const
export type Seal = (typeof seals)[number]
export type Item = { kind: 'book'; type: HandType } | { kind: 'seal'; type: Seal }
export type Levels = Partial<Record<HandType, number>>
export type Stamps = Record<string, Seal>
export function drawItem(rng: () => number): Item {
  const keys = Object.keys(upgrades) as HandType[]
  return rng() < 0.5
    ? { kind: 'book', type: keys[Math.floor(rng() * keys.length)] }
    : { kind: 'seal', type: seals[Math.floor(rng() * 4)] }
}
export const cost = (item: Item) => (item.kind === 'book' ? 3 : 4)
