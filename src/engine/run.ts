import { deck } from './cards'
import { hashSeed } from './hash'
import { mulberry32 } from './rng'
import { bossOrder, type Boss } from './boss'
import { cashOut, stageTarget, sellPrice, type Blind } from './economy'
import { resolveSlots, roundRules, jokers, type JokerId } from './jokers'
import { drawItem, cost, type Levels, type Stamps, type Item } from './consumables'
import { makeShop, rerollPrice, type Shop } from './shop'
import { applyAction, createRound, type Action, type RoundState } from './round'

export type RunAction =
  | { type: 'enter' | 'skip' | 'shop' | 'reroll' | 'leave' }
  | { type: 'round'; action: Action }
  | { type: 'buy' | 'sell'; group: 'joker' | 'item'; index: number }
  | { type: 'use'; index: number; cardId?: string }
  | { type: 'move'; from: number; to: number }
export interface RunState {
  version: 3
  runSeed: number
  ante: number
  blind: Blind
  bosses: Boss[]
  phase: 'select' | 'round' | 'settle' | 'shop' | 'won' | 'lost'
  money: number
  jokers: JokerId[]
  items: Item[]
  levels: Levels
  seals: Stamps
  round: RoundState | null
  shop: Shop | null
  payout: ReturnType<typeof cashOut> | null
  actions: RunAction[]
}
export function createRun(runSeed: number): RunState {
  if (!Number.isSafeInteger(runSeed)) throw Error('种子无效')
  return {
    version: 3,
    runSeed,
    ante: 1,
    blind: 'small',
    bosses: bossOrder(runSeed),
    phase: 'select',
    money: 4,
    jokers: [],
    items: [],
    levels: {},
    seals: {},
    round: null,
    shop: null,
    payout: null,
    actions: [],
  }
}
export const roundSeed = (seed: number, ante: number, blind: Blind) =>
  hashSeed(`${seed}-${ante}-${blind}`)
export function beginRound(s: RunState) {
  const seed = roundSeed(s.runSeed, s.ante, s.blind)
  const slots = resolveSlots(s.jokers, seed)
  const boss = s.blind === 'boss' ? s.bosses[s.ante - 1] : undefined
  return createRound(seed, roundRules(slots, boss), stageTarget(s.ante, s.blind), {
    slots,
    boss,
    levels: s.levels,
    seals: s.seals,
  })
}
function advance(s: RunState) {
  if (s.blind === 'boss') {
    s.ante++
    s.blind = 'small'
  } else s.blind = s.blind === 'small' ? 'big' : 'boss'
  s.phase = 'select'
  s.round = null
  s.shop = null
  s.payout = null
}
function ensure(ok: unknown, msg = '当前不能执行此操作'): asserts ok {
  if (!ok) throw Error(msg)
}
function at(arr: unknown[], index: number) {
  ensure(Number.isInteger(index) && index >= 0 && index < arr.length, '栏位无效')
}
export function finished(s: RunState) {
  return s.phase === 'won' || s.phase === 'lost'
}
export function applyRunAction(state: RunState, action: RunAction): RunState {
  ensure(!finished(state))
  const a =
    action.type === 'round'
      ? {
          ...action,
          action: {
            ...action.action,
            ...('ids' in action.action ? { ids: action.action.ids.slice() } : {}),
          },
        }
      : { ...action }
  const s: RunState = { ...state, actions: [...state.actions, a] }
  switch (a.type) {
    case 'enter':
      ensure(s.phase === 'select')
      s.round = beginRound(s)
      s.phase = 'round'
      break
    case 'skip':
      ensure(s.phase === 'select' && s.blind !== 'boss' && s.items.length < 2, '不可跳过或行囊已满')
      s.items = [...s.items, drawItem(mulberry32(hashSeed(`${s.runSeed}-skip-${s.ante}-${s.blind}`)))]
      advance(s)
      break
    case 'round': {
      ensure(s.phase === 'round' && s.round)
      const prior = s.round
      const next = applyAction(prior, a.action)
      s.round = next
      s.money += next.goldEarned - prior.goldEarned
      if (next.phase === 'over') {
        if (!next.passed) {
          s.phase = 'lost'
          break
        }
        s.payout = cashOut(s.blind, next.winner === 'player', next.spring, next.swapsLeft, s.money)
        s.money = s.payout.after
        s.phase = s.blind === 'boss' && s.ante === 8 ? 'won' : 'settle'
      }
      break
    }
    case 'shop':
      ensure(s.phase === 'settle')
      s.shop = makeShop(s.runSeed, s.ante, s.blind, s.jokers)
      s.phase = 'shop'
      break
    case 'leave':
      ensure(s.phase === 'shop')
      advance(s)
      break
    case 'reroll': {
      ensure(s.phase === 'shop' && s.shop)
      const price = rerollPrice(s.shop)
      ensure(price <= s.money, '铜钱不足')
      s.money -= price
      s.shop = makeShop(s.runSeed, s.ante, s.blind, s.jokers, s.shop)
      break
    }
    case 'buy': {
      ensure(s.phase === 'shop' && s.shop)
      ensure(a.group === 'joker' || a.group === 'item')
      at(s.shop.shelf, a.index)
      const shop = { ...s.shop, shelf: s.shop.shelf.slice(), items: s.shop.items.slice() }
      if (a.group === 'joker') {
        const id = shop.shelf[a.index]
        ensure(id && s.jokers.length < 5 && !s.jokers.includes(id), '丑角已售或栏位已满')
        ensure(s.money >= jokers[id].price, '铜钱不足')
        s.money -= jokers[id].price
        s.jokers = [...s.jokers, id]
        shop.shelf[a.index] = null
      } else {
        const item = shop.items[a.index]
        ensure(item && s.items.length < 2, '消耗品已售或行囊已满')
        ensure(s.money >= cost(item), '铜钱不足')
        s.money -= cost(item)
        s.items = [...s.items, item]
        shop.items[a.index] = null
      }
      s.shop = shop
      break
    }
    case 'sell':
      ensure(s.phase === 'shop')
      ensure(a.group === 'joker' || a.group === 'item')
      if (a.group === 'joker') {
        at(s.jokers, a.index)
        s.money += sellPrice(jokers[s.jokers[a.index]].price)
        s.jokers = s.jokers.filter((_, i) => i !== a.index)
      } else {
        at(s.items, a.index)
        s.money += sellPrice(cost(s.items[a.index]))
        s.items = s.items.filter((_, i) => i !== a.index)
      }
      break
    case 'use': {
      ensure(s.phase === 'select' || s.phase === 'shop')
      at(s.items, a.index)
      const item = s.items[a.index]
      if (item.kind === 'book') {
        ensure(a.cardId === undefined)
        s.levels = { ...s.levels, [item.type]: (s.levels[item.type] ?? 0) + 1 }
      } else {
        ensure(a.cardId && deck().some((c) => c.id === a.cardId), '请选择有效的牌')
        s.seals = { ...s.seals, [a.cardId]: item.type }
      }
      s.items = s.items.filter((_, i) => i !== a.index)
      break
    }
    case 'move': {
      at(s.jokers, a.from)
      at(s.jokers, a.to)
      s.jokers = s.jokers.slice()
      s.jokers.splice(a.to, 0, ...s.jokers.splice(a.from, 1))
      if (s.phase === 'round' && s.round) {
        const slots = s.round.slots.slice()
        slots.splice(a.to, 0, ...slots.splice(a.from, 1))
        s.round = { ...s.round, slots }
      }
      break
    }
    default:
      throw Error('未知操作')
  }
  return s
}
