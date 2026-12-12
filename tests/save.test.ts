import { expect, it } from 'vitest'
import { createRound, applyAction } from '../src/engine/round'
import {
  MAIN,
  BACKUP,
  encodeSave,
  clearSave,
  saveRound,
  loadSave,
  checksum,
  type SaveStorage,
} from '../src/engine/save'
class Memory implements SaveStorage {
  data = new Map<string, string>()
  get(k: string) {
    return this.data.get(k) ?? null
  }
  set(k: string, v: string) {
    this.data.set(k, v)
  }
  remove(k: string) {
    this.data.delete(k)
  }
}
function five() {
  const mem = new Memory()
  const s = createRound(29)
  const a = applyAction(s, { type: 'swap', ids: [s.hands.player[0].id] })
  const b = applyAction(a, { type: 'start' })
  const c = applyAction(b, { type: 'play', seat: 'player', ids: [b.hands.player[0].id] })
  const d = applyAction(c, { type: 'pass', seat: 'farmerA' })
  const e = applyAction(d, { type: 'pass', seat: 'farmerB' })
  for (const v of [a, b, c, d, e]) saveRound(mem, v)
  return { mem, d, e }
}
it('known FNV-1a vector', () => expect(checksum('hello')).toBe('4f9f2cab'))
it('only inputs saved', () => {
  const { e } = five()
  const data = JSON.parse(JSON.parse(encodeSave(e)).payload)
  expect(data).toEqual({ version: 1, seed: 29, rules: e.rules, target: 300, actions: e.actions })
})
it('a - five actions replay', () => {
  const { mem, e } = five()
  expect(e.actions).toHaveLength(5)
  expect(loadSave(mem)).toEqual({ state: e, from: 'main' })
})
it('b - single character changed', () => {
  const { mem, d } = five()
  mem.set(MAIN, mem.get(MAIN)!.replace('29', '28'))
  expect(loadSave(mem)).toEqual({ state: d, from: 'backup' })
})
it('c - both bad', () => {
  const { mem } = five()
  mem.set(MAIN, '{')
  mem.set(BACKUP, 'null')
  expect(loadSave(mem)).toBeNull()
})
function changed(modify: (v: any) => void, backup = false) {
  const { mem } = five()
  const v = JSON.parse(JSON.parse(mem.get(MAIN)!).payload)
  modify(v)
  const payload = JSON.stringify(v)
  mem.set(MAIN, JSON.stringify({ payload, sum: checksum(payload) }))
  if (!backup) mem.remove(BACKUP)
  return loadSave(mem)
}
it('d - rejects v2 even with correct checksum', () =>
  expect(changed((v) => (v.version = 2))).toBeNull())
it('e - rejects illegal ids with recomputed checksum', () =>
  expect(changed((v) => (v.actions[2].ids = ['H99']))).toBeNull())
it('illegal replay falls back', () =>
  expect(changed((v) => (v.actions[2].ids = ['H99']), true)?.from).toBe('backup'))
it('malformed rules', () => expect(changed((v) => delete v.rules.swaps)).toBeNull())
it('unknown action', () => expect(changed((v) => v.actions.push({ type: 'foo' }))).toBeNull())
it('broken storage', () => {
  const fail = () => {
    throw Error('unavailable')
  }
  const broken = { get: fail, set: fail, remove: fail }
  expect(loadSave(broken)).toBeNull()
  expect(saveRound(broken, createRound(1))).toBe(false)
  expect(clearSave(broken)).toBe(false)
})
it('empty storage', () => expect(loadSave(new Memory())).toBeNull())
it('game over clears both', () => {
  const { mem, e } = five()
  saveRound(mem, { ...e, phase: 'over' })
  expect(mem.data.size).toBe(0)
})
