export const blinds = ['small', 'big', 'boss'] as const
export type Blind = (typeof blinds)[number]
export const targets = [300, 500, 800, 1300, 2000, 3200, 5000, 8000]
export function targetFor(ante: number, blind: Blind) {
  if (!Number.isInteger(ante) || ante < 1 || ante > 8) throw Error('底注无效')
  return targets[ante - 1] * { small: 1, big: 1.5, boss: 2 }[blind]
}
export function cashOut(
  blind: Blind,
  playerFirst: boolean,
  spring: boolean,
  swapsLeft: number,
  money: number,
) {
  const parts = {
    base: { small: 3, big: 4, boss: 5 }[blind],
    win: playerFirst ? 2 : 0,
    spring: spring ? 3 : 0,
    swaps: swapsLeft,
    interest: Math.min(5, Math.floor(money / 5)),
  }
  const income = Object.values(parts).reduce((a, b) => a + b, 0)
  return { ...parts, before: money, income, after: money + income }
}
export const sellPrice = (price: number) => Math.max(1, Math.floor(price / 2))

// targetFor remains the R2 reference curve for archived comparisons.
// Live challenges, previews and simulations share this RC table.
export const rcTargets = [
  [300, 500, 820],
  [850, 1050, 1100],
  [1350, 1600, 1650],
  [2050, 2250, 2300],
  [2500, 2700, 2750],
  [2850, 3100, 3250],
  [3450, 3650, 3700],
  [3900, 4100, 4200],
] as const
export function stageTarget(ante: number, blind: Blind) {
  if (!Number.isInteger(ante) || ante < 1 || ante > 8) throw Error('底注无效')
  return rcTargets[ante - 1][blinds.indexOf(blind)]
}
