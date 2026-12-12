import type { Combo } from './combo'
import type { ScoreStep } from './score'
import { DEFAULT_RULES, type RuleSet } from './rules'
import { restrict, type Boss } from './boss'
import { mulberry32 } from './rng'
export type Rarity = '普通' | '稀有' | '传奇'
type Params = { suppression: number; finish: number; spring: number }
type Effect = {
  name: string
  rarity: Rarity
  price: number
  desc: string
  score?: (c: Combo, passes: number, plays: number) => Omit<ScoreStep, 'source'> | undefined
  rules?: (rules: RuleSet) => void
  param?: (p: Params) => void
}
function card(
  name: string,
  rarity: Rarity,
  price: number,
  desc: string,
  handlers: Partial<Effect> = {},
): Effect {
  return { name, rarity, price, desc, ...handlers }
}
export const jokers = {
  J01: card('算盘先生', '普通', 4, '每张 3 至 9 加 6 筹码', {
    score: (c) => ({ chips: 6 * c.cards.filter((x) => x.rank <= 9).length }),
  }),
  J02: card('对联书生', '普通', 4, '对子、连对加 4 倍率', {
    score: (c) => (['pair', 'pairStraight'].includes(c.type) ? { addMult: 4 } : undefined),
  }),
  J03: card('桃园三兄弟', '普通', 4, '三张、三带、飞机加 3 倍率', {
    score: (c) => (/^(trio|plane)/.test(c.type) ? { addMult: 3 } : undefined),
  }),
  J04: card('顺风镖师', '普通', 4, '顺子每张加 8 筹码', {
    score: (c) => (c.type === 'straight' ? { chips: c.length * 8 } : undefined),
  }),
  J05: card('记牌老太', '普通', 4, '本局农民每过一次，每手多加 1 倍率（最多 +6）', {
    score: (_, n) => ({ addMult: Math.min(n, 6) }),
  }),
  J06: card('跟屁虫', '普通', 4, '压制奖励改为加 6 倍率', {
    param: (p) => {
      p.suppression = 6
    },
  }),
  J07: card('爆竹匠', '稀有', 4, '炸弹、王炸倍率 ×2', {
    score: (c) => (['bomb', 'rocket'].includes(c.type) ? { xMult: 2 } : undefined),
  }),
  J08: card('压轴名角', '稀有', 4, '收官倍率改为 ×4', {
    param: (p) => {
      p.finish = 4
    },
  }),
  J09: card('春风得意', '稀有', 4, '农民尚未出牌时加 2 倍率，春天总分 ×3', {
    param: (p) => {
      p.spring = 3
    },
    score: (_, n, plays) => (plays ? undefined : { addMult: 2 }),
  }),
  J10: card('抢庄二叔', '稀有', 4, '底牌增加到 4 张', {
    rules: (r) => {
      r.bottomCards = 4
    },
  }),
  J11: card('长龙', '稀有', 4, '顺子 4 张起，顺子和连对可到 2', {
    rules: (r) => {
      r.minStraight = 4
      r.straightAllows2 = true
    },
  }),
  J12: card('四喜临门', '稀有', 4, '地主的四带二按炸弹处理', {
    rules: (r) => {
      r.fourTwoIsBomb = true
    },
  }),
  J13: card('歪对', '稀有', 4, '相邻两张可当对子，最高到 A', {
    rules: (r) => {
      r.adjacentPair = true
    },
  }),
  J14: card('偷梁换柱', '普通', 5, '每局多换 2 次，每次最多换 4 张', {
    rules: (r) => {
      r.swaps += 2
      r.maxSwapCards = 4
    },
  }),
  J15: card('变脸', '传奇', 10, '每局随机复制另一张已持有的丑角'),
}
export type JokerId = keyof typeof jokers
export const jokerIds = Object.keys(jokers) as JokerId[]
export type Slot = { id: JokerId; effect: JokerId }
export function resolveSlots(ids: JokerId[], seed: number): Slot[] {
  const pool = ids.filter((x) => x !== 'J15')
  const copy = pool[Math.floor(mulberry32(seed)() * pool.length)] ?? 'J15'
  return ids.map((id) => ({ id, effect: id === 'J15' ? copy : id }))
}
export function slotName(x: Slot) {
  return (x.id !== x.effect ? '变脸·' : '') + jokers[x.effect].name
}
export function roundRules(slots: Slot[], boss?: Boss): RuleSet {
  const r = { ...DEFAULT_RULES }
  for (const s of slots) jokers[s.effect].rules?.(r)
  restrict(r, boss)
  return r
}
export function params(slots: Slot[]): Params {
  const p = { suppression: 2, finish: 2, spring: 1.5 }
  for (const s of slots) jokers[s.effect].param?.(p)
  return p
}
export function jokerSteps(slots: Slot[], c: Combo, passes: number, plays: number, steps: ScoreStep[]) {
  for (const s of slots) {
    const bonus = jokers[s.effect].score?.(c, passes, plays)
    if (bonus && (bonus.chips || bonus.addMult || bonus.xMult))
      steps.push({ source: slotName(s), ...bonus })
  }
}
export function paramName(slots: Slot[], key: keyof Params, name: string) {
  const standard = params([])[key]
  const matching = slots.filter((s) => jokers[s.effect].param && params([s])[key] !== standard)
  return matching.length ? name + '·' + matching.map(slotName).join(' / ') : name
}
