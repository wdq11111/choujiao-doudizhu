import { it, expect, vi, afterEach } from 'vitest'
import {
  MAIN,
  BACKUP,
  checksum,
  loadRunSave,
  saveRun,
  encodeSave,
  encodeRunSave,
} from '../src/engine/save'
import { createRun, applyRunAction } from '../src/engine/run'
import { createRound } from '../src/engine/round'
import { scorePlay } from '../src/engine/score'
import { resolveSlots } from '../src/engine/jokers'
import { boot } from '../src/ui/storage'
import { combo } from './helpers'
afterEach(() => {
  vi.unstubAllGlobals()
})
function memory() {
  const data = new Map<string, string>()
  const api = {
    get: (k: string) => data.get(k) ?? null,
    set: (k: string, v: string) => {
      data.set(k, v)
    },
    remove: (k: string) => {
      data.delete(k)
    },
  }
  vi.stubGlobal('localStorage', { getItem: api.get, setItem: api.set, removeItem: api.remove })
  vi.stubGlobal('location', { search: '' })
  return { api, data }
}
it.each([1, 2])('invalidate v%i with UI warning and clear both slots', (version) => {
  const { api, data } = memory()
  const payload = JSON.stringify({ version, runSeed: 425, actions: [{ type: 'enter' }] })
  function fill() {
    api.set(
      MAIN,
      version === 1 ? encodeSave(createRound(7)) : JSON.stringify({ payload, sum: checksum(payload) }),
    )
    api.set(BACKUP, encodeRunSave(createRun(1)))
  }
  fill()
  expect(loadRunSave(api)).toBeNull()
  expect(data.size).toBe(0)
  fill()
  const result = boot()
  expect(result.notice).toBe('游戏已更新，旧存档已失效，已开新 run')
  expect(result.state.version).toBe(3)
  expect(data.size).toBe(0)
})
it('v3 full roundtrip including backup', () => {
  const { api } = memory()
  const a = applyRunAction(createRun(77), { type: 'enter' })
  const b = applyRunAction(a, { type: 'round', action: { type: 'start' } })
  saveRun(api, a)
  saveRun(api, b)
  expect(JSON.parse(JSON.parse(api.get(MAIN)!).payload).version).toBe(3)
  expect(loadRunSave(api)).toEqual({ state: b, from: 'main' })
  api.set(MAIN, 'bad')
  expect(loadRunSave(api)).toEqual({ state: a, from: 'backup' })
})
it.each([6, 9, 100])('J05 at %i passes: KK = 240', (farmerPasses) => {
  const s = scorePlay(combo('KK'), { slots: resolveSlots(['J05'], 1), farmerPasses })
  expect(s.total).toBe(240)
  expect(s.steps.at(-1)?.addMult).toBe(6)
})
it.each([{ type: 'shop' }, { type: 'move', from: 0, to: 99 }])(
  'illegal re-signed v3 action %o falls back to backup',
  (action) => {
    const { api } = memory()
    const good = createRun(11)
    api.set(BACKUP, encodeRunSave(good))
    const payload = JSON.stringify({ version: 3, runSeed: 11, actions: [action] })
    api.set(MAIN, JSON.stringify({ payload, sum: checksum(payload) }))
    expect(loadRunSave(api)).toEqual({ state: good, from: 'backup' })
  },
)
