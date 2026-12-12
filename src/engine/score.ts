import { upgrades, type Levels, type Stamps } from './consumables'
import { jokerSteps, params, paramName, type Slot } from './jokers'
import { isChain, muted, bosses, type Boss } from './boss'
import { point } from './cards'
import type { Combo, HandType } from './combo'
export const base: Record<HandType, [number, number]> = {
  single: [5, 1],
  pair: [10, 2],
  trio: [20, 3],
  trio1: [25, 3],
  trio2: [30, 4],
  straight: [30, 4],
  pairStraight: [40, 4],
  plane: [50, 5],
  plane1: [60, 5],
  plane2: [60, 5],
  four2: [50, 5],
  four22: [50, 5],
  bomb: [60, 7],
  rocket: [100, 8],
}
export interface ScoreStep {
  source: string
  chips?: number
  addMult?: number
  xMult?: number
  setMult?: number
  coins?: number
}
export interface ScoreResult {
  chips: number
  mult: number
  total: number
  steps: ScoreStep[]
}
export type ScoreHook = (ctx: ScoreContext & { combo: Combo }, steps: ScoreStep[]) => void
export interface ScoreContext {
  slots?: Slot[]
  farmerPasses?: number
  farmerPlays?: number
  levels?: Levels
  seals?: Stamps
  boss?: Boss
  suppression?: boolean
  finishing?: boolean
  hooks?: readonly ScoreHook[]
}
export function scorePlay(combo: Combo, ctx: ScoreContext = {}): ScoreResult {
  const { type, length, cards } = combo
  const [chips0, mult0] = base[type]
  const steps: ScoreStep[] = [{ source: '牌型', chips: chips0, addMult: mult0 }]
  if (type === 'straight' && length > 5) steps.push({ source: '长度', chips: 10 * (length - 5) })
  if (type === 'pairStraight' && length > 6)
    steps.push({ source: '长度', chips: 15 * (length / 2 - 3) })
  if (type === 'plane' || type === 'plane1' || type === 'plane2') {
    const extra = length / { plane: 3, plane1: 4, plane2: 5 }[type] - 2
    if (extra > 0) steps.push({ source: '长度', chips: 25 * extra, addMult: extra })
  }
  steps.push({ source: '点数', chips: cards.reduce((v, c) => v + point(c.rank), 0) })
  const slots = ctx.slots ?? [],
    p = params(slots)
  const level = ctx.levels?.[type] ?? 0
  if (level)
    steps.push({
      source: '秘籍 Lv.' + level,
      chips: level * upgrades[type][0],
      addMult: level * upgrades[type][1],
    })
  if (ctx.seals)
    for (const card of cards) {
      const seal = ctx.seals[card.id]
      if (seal === 'jade') steps.push({ source: '玉印', chips: 25 })
      if (seal === 'red') steps.push({ source: '朱印', addMult: 3 })
      if (seal === 'gold') steps.push({ source: '金印', coins: 2 })
    }
  if (ctx.boss === 'duanlong' && isChain(type)) steps.push({ source: '断龙', setMult: 1 })
  if (ctx.suppression)
    steps.push({ source: paramName(slots, 'suppression', '压制'), addMult: p.suppression })
  jokerSteps(slots, combo, ctx.farmerPasses ?? 0, ctx.farmerPlays ?? 0, steps)
  for (const hook of ctx.hooks ?? []) hook({ ...ctx, combo }, steps)
  if (ctx.finishing) steps.push({ source: paramName(slots, 'finish', '收官'), xMult: p.finish })
  if (ctx.boss === 'danbao' && (type === 'single' || type === 'pair'))
    steps.push({ source: '单薄', xMult: 0.5 })
  if (ctx.boss && muted(type, ctx.boss)) steps.push({ source: bosses[ctx.boss][0], setMult: 0 })
  let chips = 0,
    mult = 0
  for (const s of steps) {
    chips += s.chips ?? 0
    mult = s.setMult ?? (mult + (s.addMult ?? 0)) * (s.xMult ?? 1)
  }
  return { chips, mult, total: Math.floor(chips * mult), steps }
}
export const springScore = (score: number, slots: Slot[] = []) =>
  Math.floor(score * params(slots).spring)
