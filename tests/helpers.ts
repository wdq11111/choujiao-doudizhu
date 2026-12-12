import { deck, type Card } from '../src/engine/cards'
import { detectCombo } from '../src/engine/combo'
import { DEFAULT_RULES, type RuleSet } from '../src/engine/rules'
const faces = '---3456789TJQKA2br'
export function cards(s: string): Card[] {
  const pool = deck()
  return Array.from(s, (ch) => {
    const i = pool.findIndex((c) => c.rank === faces.indexOf(ch))
    if (i < 0) throw Error('bad fixture ' + s)
    return pool.splice(i, 1)[0]
  })
}
export const rules = (patch: Partial<RuleSet> = {}) => ({ ...DEFAULT_RULES, ...patch })
export const combo = (s: string) => detectCombo(cards(s), rules(), true)!
