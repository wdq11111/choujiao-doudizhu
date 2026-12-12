import { it, expect } from 'vitest'
import { cashOut, sellPrice, blinds, targetFor } from '../src/engine/economy'
import { makeShop, rerollPrice, shopSeed } from '../src/engine/shop'
import { applyRunAction as step, createRun, roundSeed, type RunState } from '../src/engine/run'
import { createRound } from '../src/engine/round'
import {
  encodeSave,
  loadRunSave,
  saveRun,
  MAIN,
  BACKUP,
  checksum,
  encodeRunSave,
} from '../src/engine/save'
import { jokerIds } from '../src/engine/jokers'
import { botAction } from '../scripts/runs'
import { proof } from '../scripts/proof'
class Memory {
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
function play(seed: number) {
  let s = step(createRun(seed), { type: 'enter' })
  s = step(s, { type: 'round', action: { type: 'start' } })
  while (s.phase === 'round') s = step(s, { type: 'round', action: botAction(s) })
  return s
}
const shop = step(play(425), { type: 'shop' })
it('24 targets', () =>
  expect(Array.from({ length: 8 }, (_, i) => blinds.map((b) => targetFor(i + 1, b)))).toEqual([
    [300, 450, 600],
    [500, 750, 1000],
    [800, 1200, 1600],
    [1300, 1950, 2600],
    [2000, 3000, 4000],
    [3200, 4800, 6400],
    [5000, 7500, 10000],
    [8000, 12000, 16000],
  ]))
it('FNV seeds', () => {
  expect(roundSeed(11, 1, 'big')).toBe(parseInt(checksum('11-1-big'), 16))
  expect(shopSeed(11, 1, 'boss', 3)).toBe(parseInt(checksum('11-shop-1-boss-3'), 16))
})
it('small +6 = 10', () =>
  expect(cashOut('small', true, false, 1, 4)).toMatchObject({ income: 6, after: 10, interest: 0 }))
it('boss +17 = 57', () =>
  expect(cashOut('boss', true, true, 2, 40)).toMatchObject({ income: 17, after: 57, interest: 5 }))
it('big +5 = 12', () =>
  expect(cashOut('big', false, false, 0, 7)).toMatchObject({ income: 5, after: 12, interest: 1 }))
it('shop reproducible and excludes owned for 1000 seeds', () => {
  for (let i = 0; i < 1000; i++) {
    const ids = Array.from({ length: 5 }, (_, j) => jokerIds[(i + 2 * j) % 15])
    const s = makeShop(i, 3, 'boss', ids)
    expect(s).toEqual(makeShop(i, 3, 'boss', ids))
    expect(new Set([...ids, ...s.shelf]).size).toBe(7)
    expect(s.items).toHaveLength(2)
  }
})
it('reroll 5/6/7 retains purchased item holes, next price 5', () => {
  let s = step({ ...shop, money: 100 }, { type: 'buy', group: 'item', index: 0 })
  const items = s.shop!.items
  for (const price of [5, 6, 7]) {
    const money = s.money
    expect(rerollPrice(s.shop!)).toBe(price)
    s = step(s, { type: 'reroll' })
    expect(s.money).toBe(money - price)
    expect(s.shop!.items).toEqual(items)
  }
  const next = step(step(s, { type: 'leave' }), { type: 'enter' })
  expect(rerollPrice(step({ ...next, phase: 'settle' }, { type: 'shop' }).shop!)).toBe(5)
})
it('sell floors 7/4/1', () => expect([7, 4, 1].map(sellPrice)).toEqual([3, 2, 1]))
it('no money or inventory space', () => {
  for (const group of ['joker', 'item'] as const) {
    expect(() => step({ ...shop, money: 0 }, { type: 'buy', group, index: 0 })).toThrow()
    expect(() =>
      step(
        {
          ...shop,
          items: [
            { kind: 'seal', type: 'gold' },
            { kind: 'book', type: 'pair' },
          ],
          jokers: jokerIds.slice(0, 5),
        },
        { type: 'buy', group, index: 0 },
      ),
    ).toThrow()
  }
})
it('buy/sell and immutable stock', () => {
  const s = step(shop, { type: 'buy', group: 'joker', index: 0 })
  expect(shop.shop!.shelf[0]).toBe('J14')
  expect(s.shop!.shelf[0]).toBeNull()
  expect(() => step(s, { type: 'buy', group: 'joker', index: 0 })).toThrow()
  expect(step(s, { type: 'sell', group: 'joker', index: 0 }).money).toBe(s.money + 2)
})
it('skip two, no money, boss locked, full bag blocked', () => {
  const a = step(createRun(5), { type: 'skip' }),
    b = step(a, { type: 'skip' })
  expect(b.items).toHaveLength(2)
  expect(b.money).toBe(4)
  expect(b.blind).toBe('boss')
  expect(() => step({ ...b, items: [] }, { type: 'skip' })).toThrow()
  expect(() => step({ ...b, blind: 'small' }, { type: 'skip' })).toThrow()
})
it('overwrite seal, permanent book and no use during round', () => {
  const a = createRun(9)
  a.items = [
    { kind: 'seal', type: 'red' },
    { kind: 'book', type: 'pair' },
  ]
  a.seals = { H13: 'gold' }
  const b = step(a, { type: 'use', index: 0, cardId: 'H13' })
  expect(b.seals.H13).toBe('red')
  expect(a.seals.H13).toBe('gold')
  expect(() => step(a, { type: 'use', index: 0, cardId: 'H99' })).toThrow()
  expect(() => step(step(b, { type: 'enter' }), { type: 'use', index: 0 })).toThrow()
  expect(step(step(b, { type: 'use', index: 0 }), { type: 'enter' }).round!.levels.pair).toBe(1)
})
it('move J15 preserves its copied effect', () => {
  const s = step({ ...createRun(6), jokers: ['J15', 'J01', 'J06'] }, { type: 'enter' })
  const u = step(s, { type: 'move', from: 0, to: 2 })
  expect(u.round!.slots[2]).toEqual(s.round!.slots[0])
  expect(u.jokers).toEqual(['J01', 'J06', 'J15'])
})
it('defeat is terminal without payout', () => {
  const a = step({ ...createRun(99), ante: 8 }, { type: 'enter' })
  let s = step(a, { type: 'round', action: { type: 'start' } })
  while (s.phase === 'round') s = step(s, { type: 'round', action: botAction(s) })
  expect(s).toMatchObject({ phase: 'lost', payout: null, money: 4 })
  expect(() => step(s, { type: 'shop' })).toThrow()
})
it('seed 425 real 24-stage victory without skips or fixture changes', () => {
  const s = proof(425)
  expect(s.phase).toBe('won')
  expect(s.round!.score).toBe(13166)
  expect(s.actions.filter((a) => a.type === 'enter')).toHaveLength(24)
  expect(s.actions.filter((a) => a.type === 'shop')).toHaveLength(23)
  const m = new Memory()
  saveRun(m, shop)
  saveRun(m, s)
  expect(m.data.size).toBe(0)
})
const a = step(createRun(425), { type: 'enter' }),
  b = step(a, { type: 'round', action: { type: 'start' } })
const c = step(b, { type: 'round', action: botAction(b) })
function replay(s: RunState) {
  const m = new Memory()
  saveRun(m, s)
  expect(loadRunSave(m)).toEqual({ state: s, from: 'main' })
  const v3 = JSON.parse(JSON.parse(encodeRunSave(s)).payload)
  expect(v3).toEqual({ version: 3, runSeed: s.runSeed, actions: s.actions })
  // Preserve the historical v2 wire contract as an explicit rejection fixture.
  const legacy = encodeLegacyRun(s)
  m.set(MAIN,legacy)
  expect(loadRunSave(m)).toBeNull()
  const v = JSON.parse(JSON.parse(legacy).payload)
  expect(v).toEqual({ version: 2, runSeed: s.runSeed, actions: s.actions })
}
it('v2 round replay', () => replay(c))
it('v2 shop replay after purchase use and leave', () => {
  replay(shop)
  let s = step(shop, { type: 'buy', group: 'item', index: 0 })
  s = step(s, { type: 'use', index: 0 })
  replay(s)
  replay(step(s, { type: 'leave' }))
})
it('v2 move and sell replay', () => {
  let s = step(step(shop, { type: 'buy', group: 'joker', index: 0 }), { type: 'leave' })
  s = step(s, { type: 'enter' })
  s = step(s, { type: 'round', action: { type: 'start' } })
  while (s.phase === 'round') s = step(s, { type: 'round', action: botAction(s) })
  s = step(s, { type: 'shop' })
  s = step(s, { type: 'buy', group: 'joker', index: 0 })
  s = step(s, { type: 'move', from: 0, to: 1 })
  replay(s)
  replay(step(s, { type: 'sell', group: 'joker', index: 0 }))
})
it('bad main restores previous, both bad return null', () => {
  const m = new Memory()
  saveRun(m, b)
  saveRun(m, c)
  m.set(MAIN, '{')
  expect(loadRunSave(m)).toEqual({ state: b, from: 'backup' })
  m.set(MAIN, 'abc')
  m.set(BACKUP, 'bad')
  expect(loadRunSave(m)).toBeNull()
})
it('illegal resummed actions rejected', () => {
  const m = new Memory()
  const payload = JSON.stringify({ version: 2, runSeed: 1, actions: [{ type: 'shop' }] })
  m.set(MAIN, JSON.stringify({ payload, sum: checksum(payload) }))
  expect(loadRunSave(m)).toBeNull()
})
it('v1 invalidated and both slots cleared', () => {
  const m = new Memory()
  m.set(MAIN, encodeSave(createRound(1)))
  m.set(BACKUP, encodeSave(createRound(2)))
  let warned = false
  expect(
    loadRunSave(m, () => {
      warned = true
    }),
  ).toBeNull()
  expect(warned).toBe(true)
  expect(m.data.size).toBe(0)
})
it('storage read failure', () => {
  const bad = () => {
    throw Error()
  }
  expect(loadRunSave({ get: bad, set: bad, remove: bad })).toBeNull()
})
it('v2 skip + seal replay', () => {
  const s = step(createRun(0), { type: 'skip' })
  expect(s.items[0].kind).toBe('seal')
  replay(step(s, { type: 'use', index: 0, cardId: 'H13' }))
})
it('v2 reroll retained', () => replay(step(shop, { type: 'reroll' })))
it('v2 rejects invalid reorder target with valid sum', () => {
  const m = new Memory()
  const payload = JSON.stringify({
    version: 2,
    runSeed: 4,
    actions: [{ type: 'move', from: 0, to: 4 }],
  })
  m.set(MAIN, JSON.stringify({ payload, sum: checksum(payload) }))
  expect(loadRunSave(m)).toBeNull()
})
it('v2 losing run clears storage', () => {
  const m = new Memory()
  saveRun(m, b)
  saveRun(m, c)
  saveRun(m, { ...c, phase: 'lost' })
  expect(m.data.size).toBe(0)
})
function encodeLegacyRun({ runSeed, actions }: RunState) {
  const payload = JSON.stringify({ version: 2, runSeed, actions })
  return JSON.stringify({ payload, sum: checksum(payload) })
}
