import { resolvePlay } from './wild'
import type { Slot } from './jokers'
import type { Boss } from './boss'
import type { Levels, Stamps } from './consumables'
import { deal, order, type Card, type Seat } from './cards'
import { DEFAULT_RULES, type RuleSet } from './rules'
import { mulberry32, shuffle } from './rng'
import { detectCombo, type Combo } from './combo'
import { canBeat } from './beat'
import { scorePlay, springScore, type ScoreResult } from './score'

export type Action =
  | { type: 'start' }
  | { type: 'swap'; ids: string[] }
  | { type: 'play'; seat: Seat; ids: string[] }
  | { type: 'pass'; seat: Seat }
export interface PlayLog {
  seat: Seat
  combo: Combo | null
  score?: ScoreResult
}
export interface Modifiers {
  slots: Slot[]
  boss?: Boss
  levels: Levels
  seals: Stamps
}
export interface RoundState extends Modifiers {
  farmerPasses: number
  goldEarned: number
  seed: number
  rules: RuleSet
  target: number
  hands: Record<Seat, Card[]>
  bottom: Card[]
  phase: 'prep' | 'play' | 'over'
  turn: Seat
  lastPlay: { seat: Seat; combo: Combo } | null
  passCount: number
  swapsLeft: number
  score: number
  farmerPlays: number
  log: PlayLog[]
  actions: Action[]
  winner: Seat | null
  spring: boolean
  passed: boolean
}
const next: Record<Seat, Seat> = { player: 'farmerA', farmerA: 'farmerB', farmerB: 'player' }

export function createRound(
  seed: number,
  rules: RuleSet = DEFAULT_RULES,
  target = 300,
  mods: Partial<Modifiers> = {},
): RoundState {
  if (!Number.isSafeInteger(target) || target <= 0) throw Error('目标分无效')
  return {
    slots: mods.slots ?? [],
    boss: mods.boss,
    levels: mods.levels ?? {},
    seals: mods.seals ?? {},
    farmerPasses: 0,
    goldEarned: 0,
    seed,
    rules: { ...rules },
    target,
    ...deal(seed, rules),
    phase: 'prep',
    turn: 'player',
    lastPlay: null,
    passCount: 0,
    swapsLeft: rules.swaps,
    score: 0,
    farmerPlays: 0,
    log: [],
    actions: [],
    winner: null,
    spring: false,
    passed: false,
  }
}

function pick(hand: Card[], ids: string[]) {
  if (!Array.isArray(ids) || !ids.length) throw Error('请先选牌')
  const cards = hand.filter((c) => ids.includes(c.id))
  if (cards.length !== ids.length) throw Error('重复牌或不在手中的牌')
  return cards
}

function exchange(s: RoundState, ids: string[]) {
  if (s.swapsLeft < 1 || ids.length > s.rules.maxSwapCards) throw Error('换牌超限')
  // Swap streams are independent of the number of PRNG draws used when dealing.
  const rng = mulberry32(s.seed + Math.imul(0x9e3779b9, s.rules.swaps - s.swapsLeft + 1))
  const give = shuffle(pick(s.hands.player, ids), rng)
  const farmers = ['farmerA', 'farmerB'] as const
  const slots = shuffle(
    farmers.flatMap((seat) => s.hands[seat].map((_, i) => ({ seat, i }))),
    rng,
  )
  const hands = {
    player: s.hands.player.filter((c) => !ids.includes(c.id)),
    farmerA: s.hands.farmerA.slice(),
    farmerB: s.hands.farmerB.slice(),
  }
  give.forEach((card, i) => {
    const slot = slots[i]
    hands.player.push(hands[slot.seat][slot.i])
    hands[slot.seat][slot.i] = card
  })
  Object.values(hands).forEach((h) => h.sort(order))
  s.hands = hands
  s.swapsLeft--
}

function context(s: RoundState, length: number) {
  return {
    suppression: !!s.lastPlay && s.lastPlay.seat !== 'player',
    finishing: length === s.hands.player.length,
    slots: s.slots,
    levels: s.levels,
    seals: s.seals,
    boss: s.boss,
    farmerPasses: s.farmerPasses,
    farmerPlays: s.farmerPlays,
  }
}
export function playerCombo(s: RoundState, cards: readonly Card[]) {
  return resolvePlay(cards, s.rules, context(s, cards.length), s.lastPlay?.combo)
}
export function preview(s: RoundState, combo: Combo) {
  return scorePlay(combo, context(s, combo.length))
}

export function applyAction(state: RoundState, action: Action): RoundState {
  if (state.phase === 'over') throw Error('本局已结束')
  const entry = 'ids' in action ? { ...action, ids: action.ids.slice() } : { ...action }
  const s: RoundState = { ...state, actions: [...state.actions, entry] }
  if (action.type === 'start' || action.type === 'swap') {
    if (s.phase !== 'prep') throw Error('已结束准备')
    if (action.type === 'start') s.phase = 'play'
    else exchange(s, action.ids)
    return s
  }
  if (s.phase !== 'play' || action.seat !== s.turn) throw Error('未轮到该座位')
  const seat = s.turn
  if (action.type === 'pass') {
    if (!s.lastPlay) throw Error('领出不能过')
    if (seat !== 'player') s.farmerPasses++
    s.log = [...s.log, { seat, combo: null }]
    if (++s.passCount === 2) {
      s.turn = s.lastPlay.seat
      s.lastPlay = null
      s.passCount = 0
    } else s.turn = next[seat]
    return s
  }
  if (action.type !== 'play') throw Error('未知操作')
  const hand = s.hands[seat]
  const picked = pick(hand, action.ids)
  const combo = seat === 'player' ? playerCombo(s, picked) : detectCombo(picked, s.rules, false)
  if (!combo || !canBeat(s.lastPlay?.combo ?? null, combo)) throw Error('出牌不合法')
  const log: PlayLog = { seat, combo }
  if (seat === 'player') {
    log.score = preview(s, combo)
    s.score += log.score.total
    s.goldEarned += log.score.steps.reduce((sum, v) => sum + (v.coins ?? 0), 0)
  } else s.farmerPlays++
  s.hands = { ...s.hands, [seat]: hand.filter((c) => !action.ids.includes(c.id)) }
  s.lastPlay = { seat, combo }
  s.log = [...s.log, log]
  s.passCount = 0
  if (!s.hands[seat].length) {
    s.phase = 'over'
    s.winner = seat
    s.spring = s.farmerPlays === 0
    if (s.spring) s.score = springScore(s.score, s.slots)
    s.farmerPasses = 0
    s.passed = s.score >= s.target
  } else s.turn = next[seat]
  return s
}
