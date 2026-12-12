export interface RuleSet {
  bottomCards: number
  minStraight: number
  straightAllows2: boolean
  adjacentPair: boolean
  fourTwoIsBomb: boolean
  swaps: number
  maxSwapCards: number
}
export const DEFAULT_RULES: Readonly<RuleSet> = Object.freeze({
  bottomCards: 3,
  minStraight: 5,
  straightAllows2: false,
  adjacentPair: false,
  fourTwoIsBomb: false,
  swaps: 2,
  maxSwapCards: 3,
})
export function validRules(r: RuleSet) {
  return (
    r &&
    Object.keys(r).length === Object.keys(DEFAULT_RULES).length &&
    [0, 3, 4].includes(r.bottomCards) &&
    Number.isInteger(r.minStraight) &&
    r.minStraight >= 4 &&
    r.minStraight <= 13 &&
    Number.isSafeInteger(r.swaps) &&
    r.swaps >= 0 &&
    Number.isInteger(r.maxSwapCards) &&
    r.maxSwapCards >= 1 &&
    r.maxSwapCards <= 21 &&
    [r.straightAllows2, r.adjacentPair, r.fourTwoIsBomb].every((x) => typeof x === 'boolean')
  )
}
