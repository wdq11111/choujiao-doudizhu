import { applyRunAction as step, createRun, type RunState } from '../src/engine/run'
import { aiChoose, botChoose } from '../src/engine/ai'
import { jokers } from '../src/engine/jokers'
import { type Action } from '../src/engine/round'
export function shopBot(s: RunState, rng: () => number) {
  const shop = s.shop!
  const affordable = shop.shelf.flatMap((id, i) => (id && jokers[id].price <= s.money ? [i] : []))
  if (s.jokers.length < 5 && affordable.length) {
    const index = affordable[Math.floor(rng() * affordable.length)]
    s = step(s, { type: 'buy', group: 'joker', index })
  }
  for (let i = 0; i < shop.items.length; i++) {
    if (shop.items[i]?.kind === 'book' && s.money >= 3 && s.items.length < 2) {
      s = step(s, { type: 'buy', group: 'item', index: i })
      s = step(s, { type: 'use', index: s.items.length - 1 })
    }
  }
  return step(s, { type: 'leave' })
}
export function botAction(s: RunState): Action {
  const r = s.round!,
    seat = r.turn
  const move = seat === 'player' ? botChoose(r) : aiChoose(r, seat)
  return move === 'pass' ? { type: 'pass', seat } : { type: 'play', seat, ids: move.map((c) => c.id) }
}
