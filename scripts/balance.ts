import { applyRunAction as step, createRun } from '../src/engine/run'
import { playerCombo, type Action } from '../src/engine/round'
import { detectCombo } from '../src/engine/combo'
import { canBeat } from '../src/engine/beat'
import { aiChoose } from '../src/engine/ai'
import { mulberry32 } from '../src/engine/rng'
import { hashSeed } from '../src/engine/hash'
import { bosses, type Boss } from '../src/engine/boss'
import { type JokerId } from '../src/engine/jokers'
import { chooseV2, buy, type Strategy, type Usage } from './player-v2'
export const strategies: Strategy[] = ['nobuy', 'random', 'greedy']
export type Stage = { points: number; target: number; boss?: Boss }
export function runOne(
  seed: number,
  policy: Strategy,
  totals: { illegal: number; plays: number },
  gift?: JokerId,
) {
  let s = createRun(seed)
  if (gift) s.jokers = [gift]
  const usage: Usage = {},
    rng = mulberry32(hashSeed(seed + '-bot')),
    stages: Stage[] = []
  while (s.phase === 'select') {
    s = step(s, { type: 'enter' })
    s = step(s, { type: 'round', action: { type: 'start' } })
    let r = s.round!
    while (r.phase === 'play') {
      if (r.actions.length >= 200) throw Error('too many actions')
      const seat = r.turn
      const move = seat === 'player' ? chooseV2(r) : aiChoose(r, seat)
      let action: Action
      if (move === 'pass') {
        if (!r.lastPlay) {
          totals.illegal++
          throw Error('pass on lead')
        }
        action = { type: 'pass', seat }
      } else {
        const c = seat === 'player' ? playerCombo(r, move) : detectCombo(move, r.rules, false)
        if (
          !c ||
          !canBeat(r.lastPlay?.combo ?? null, c) ||
          !move.every((x) => r.hands[seat].some((y) => y.id === x.id))
        ) {
          totals.illegal++
          throw Error('bad play')
        }
        if (seat === 'player') usage[c.type] = (usage[c.type] ?? 0) + 1
        totals.plays++
        action = { type: 'play', seat, ids: move.map((c) => c.id) }
      }
      s = step(s, { type: 'round', action })
      r = s.round!
    }
    stages.push({ points: r.score, target: r.target, boss: r.boss })
    if (s.phase === 'won' || s.phase === 'lost') break
    s = buy(step(s, { type: 'shop' }), policy, rng, usage)
  }
  return stages
}
export function summarize(records: Stage[][], policy: Strategy) {
  const passed = Array(8).fill(0) as number[],
    boss = Object.fromEntries(Object.keys(bosses).map((k) => [k, [0, 0]]))
  let wins = 0
  for (const stages of records) {
    let won = false
    for (const [i, v] of stages.entries()) {
      const ok = v.points >= v.target
      if (v.boss) {
        boss[v.boss][0]++
        if (ok) {
          boss[v.boss][1]++
          passed[(i - 2) / 3]++
        }
      }
      if (!ok) break
      if (i === 23) won = true
    }
    if (won) wins++
  }
  const n = records.length
  const rate = (v: number, d: number) => (d ? +((100 * v) / d).toFixed(2) : null)
  return {
    policy,
    n,
    wins,
    passed,
    percent: passed.map((v) => rate(v, n)),
    boss: Object.fromEntries(
      Object.entries(boss).map(([k, [n, w]]) => [k, { n, passed: w, percent: rate(w, n) }]),
    ),
  }
}
export function batch(n: number, policy: Strategy, offset: number, gift?: JokerId) {
  const stats = { illegal: 0, plays: 0, exceptions: 0 },
    records: Stage[][] = []
  for (let i = 1; i <= n; i++)
    try {
      records.push(runOne(i + offset, policy, stats, gift))
    } catch (e) {
      stats.exceptions++
      if (stats.exceptions < 4) console.error(i, e)
    }
  if (stats.exceptions || stats.illegal) process.exitCode = 1
  const summary = { ...summarize(records, policy), ...stats, offset, gift }
  console.log(JSON.stringify(summary))
}
