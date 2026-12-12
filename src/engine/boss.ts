import { mulberry32, shuffle } from './rng'
import type { RuleSet } from './rules'
import type { HandType } from './combo'
export const bosses = {
  duanlong: ['断龙', '顺子、连对和飞机的初始倍率降为 1'],
  baiban: ['白板', '不拿底牌，三家各 17 张'],
  yapao: ['哑炮', '炸弹和王炸可以压牌，但得 0 分'],
  gaoshou: ['高手', '地主余牌不超过 10 张时，农民就会动用炸弹。下家积极压牌，上家为队友让牌。'],
  jinhuan: ['禁换', '本局不能换牌'],
  danbao: ['单薄', '单张和对子得分减半'],
} as const
export type Boss = keyof typeof bosses
export function bossOrder(seed: number) {
  const rng = mulberry32(seed)
  const keys = Object.keys(bosses) as Boss[]
  const first = shuffle(keys, rng),
    second = shuffle(keys, rng)
  if (first.at(-1) === second[0]) [second[0], second[1]] = [second[1], second[0]]
  return first.concat(second.slice(0, 2))
}
export function restrict(rules: RuleSet, boss?: Boss) {
  if (boss === 'baiban') rules.bottomCards = 0
  if (boss === 'jinhuan') rules.swaps = 0
}
export const isChain = (t: HandType) =>
  ['straight', 'pairStraight', 'plane', 'plane1', 'plane2'].includes(t)
export const muted = (t: HandType, b?: Boss) => b === 'yapao' && (t === 'bomb' || t === 'rocket')
