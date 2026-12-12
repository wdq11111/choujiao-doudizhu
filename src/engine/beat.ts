import type { Combo } from './combo'
export function canBeat(prev: Combo | null, next: Combo): boolean {
  if (!prev) return true
  if (prev.type === 'rocket') return false
  if (next.type === 'rocket') return true
  if (next.type === 'bomb') return prev.type !== 'bomb' || next.mainRank > prev.mainRank
  return next.type === prev.type && next.length === prev.length && next.mainRank > prev.mainRank
}
