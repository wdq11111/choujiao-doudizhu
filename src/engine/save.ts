import { applyAction, createRound, type Action, type RoundState } from './round'
import type { RuleSet } from './rules'

export interface SaveStorage {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}
interface RecordV1 {
  version: 1
  seed: number
  rules: RuleSet
  target: number
  actions: Action[]
}
export const MAIN = 'ddz-save-main',
  BACKUP = 'ddz-save-backup'
import { checksum } from './hash'
export { checksum }
export function encodeSave({ seed, rules, target, actions }: RoundState) {
  const record: RecordV1 = { version: 1, seed, rules, target, actions }
  const payload = JSON.stringify(record)
  return JSON.stringify({ payload, sum: checksum(payload) })
}
function verifyAction(a: Action) {
  const fields = { start: 1, swap: 2, pass: 2, play: 3 }
  if (!a || !Object.hasOwn(fields, a.type) || Object.keys(a).length !== fields[a.type]) return false
  if ((a.type === 'pass' || a.type === 'play') && !['player', 'farmerA', 'farmerB'].includes(a.seat))
    return false
  if (a.type === 'play' || a.type === 'swap')
    return Array.isArray(a.ids) && a.ids.length <= 21 && a.ids.every((id) => typeof id === 'string')
  return true
}
function decode(raw: string): RoundState | null {
  if (raw.length > 1_000_000) return null
  const { payload, sum } = JSON.parse(raw)
  if (typeof payload !== 'string' || checksum(payload) !== sum) return null
  const v: RecordV1 = JSON.parse(payload)
  if (
    v.version !== 1 ||
    !v.rules ||
    v.target === undefined ||
    Object.keys(v).length !== 5 ||
    !Array.isArray(v.actions) ||
    v.actions.length > 4096
  )
    return null
  let state = createRound(v.seed, v.rules, v.target)
  for (const a of v.actions) {
    if (!verifyAction(a)) return null
    state = applyAction(state, a)
  }
  return state
}
export function loadSave(storage: SaveStorage): { state: RoundState; from: 'main' | 'backup' } | null {
  for (const [key, from] of [
    [MAIN, 'main'],
    [BACKUP, 'backup'],
  ] as const) {
    try {
      const raw = storage.get(key)
      const state = raw && decode(raw)
      if (state) return { state, from }
    } catch {
      /* Read failures and invalid actions invalidate only this slot. */
    }
  }
  return null
}
export function clearSave(storage: SaveStorage) {
  let ok = true
  for (const key of [MAIN, BACKUP]) {
    try {
      storage.remove(key)
    } catch {
      ok = false
    }
  }
  return ok
}
export function saveRound(storage: SaveStorage, state: RoundState) {
  if (state.phase === 'over') return clearSave(storage)
  try {
    const old = storage.get(MAIN)
    if (old !== null) storage.set(BACKUP, old)
    storage.set(MAIN, encodeSave(state))
    return true
  } catch {
    return false
  }
}

// Keep the v1 single-round API for existing callers. The game uses only these v3 entry points.
import { createRun, applyRunAction, finished, type RunState, type RunAction } from './run'
export function encodeRunSave({ runSeed, actions }: RunState) {
  const payload = JSON.stringify({ version: 3, runSeed, actions })
  return JSON.stringify({ payload, sum: checksum(payload) })
}
function validRunAction(a: RunAction) {
  if (!a || typeof a.type !== 'string') return false
  const size = Object.keys(a).length
  switch (a.type) {
    case 'round':
      return size === 2 && verifyAction(a.action)
    case 'enter':
    case 'skip':
    case 'leave':
    case 'shop':
    case 'reroll':
      return size === 1
    case 'move':
      return size === 3
    case 'buy':
    case 'sell':
      return size === 3 && (a.group === 'joker' || a.group === 'item')
    case 'use':
      return size === (a.cardId === undefined ? 2 : 3)
    default:
      return false
  }
}
export function loadRunSave(
  storage: SaveStorage,
  oldVersion?: () => void,
): { state: RunState; from: 'main' | 'backup' } | null {
  for (const [key, from] of [
    [MAIN, 'main'],
    [BACKUP, 'backup'],
  ] as const) {
    try {
      const raw = storage.get(key)
      if (!raw || raw.length > 2000000) continue
      const { payload, sum } = JSON.parse(raw)
      if (typeof payload !== 'string' || checksum(payload) !== sum) continue
      const v = JSON.parse(payload)
      if (v.version === 1 || v.version === 2) {
        clearSave(storage)
        oldVersion?.()
        return null
      }
      if (
        v.version !== 3 ||
        Object.keys(v).length !== 3 ||
        !Array.isArray(v.actions) ||
        v.actions.length > 12000
      )
        continue
      let s = createRun(v.runSeed)
      for (const a of v.actions) {
        if (!validRunAction(a)) throw Error('操作格式无效')
        s = applyRunAction(s, a)
      }
      if (finished(s)) {
        clearSave(storage)
        return null
      }
      if (from === 'backup') {
        try {
          storage.set(MAIN, raw)
        } catch {
          /* Read-only storage can still restore. */
        }
      }
      return { state: s, from }
    } catch {
      /* Try the next slot on malformed JSON, inaccessible storage or illegal replay. */
    }
  }
  return null
}
export function saveRun(storage: SaveStorage, s: RunState) {
  if (finished(s)) return clearSave(storage)
  try {
    const old = storage.get(MAIN)
    if (old !== null) storage.set(BACKUP, old)
    storage.set(MAIN, encodeRunSave(s))
    return true
  } catch {
    return false
  }
}
