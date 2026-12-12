// Produce reproducible, legal v2 action logs for the separate browser smoke test.
import { writeFileSync } from 'node:fs'
import { shopBot, botAction } from './runs'
import { applyRunAction as step, createRun, type RunState } from '../src/engine/run'
import { mulberry32 } from '../src/engine/rng'
import { hashSeed } from '../src/engine/hash'
import { encodeRunSave } from '../src/engine/save'
export function proof(seed: number, save = false) {
  let s = createRun(seed)
  const rng = mulberry32(hashSeed(seed + '-bot'))
  const record = (name: string, v: RunState) => {
    if (save) writeFileSync('evidence/' + name + '.json', encodeRunSave(v))
  }
  while (s.phase === 'select') {
    s = step(s, { type: 'enter' })
    s = step(s, { type: 'round', action: { type: 'start' } })
    let first = true
    while (s.phase === 'round') {
      if (s.ante === 2 && s.blind === 'small' && first) record('scoring', s)
      first = false
      const prev = s
      s = step(s, { type: 'round', action: botAction(s) })
      if (s.phase === 'won') record('final-move', prev)
    }
    if (save)
      console.log(
        s.ante,
        s.blind,
        s.jokers.join(','),
        s.round?.score,
        s.round?.target,
        s.phase,
        s.money,
        s.round?.boss ?? '-',
      )
    if (s.phase !== 'settle') break
    s = step(s, { type: 'shop' })
    if (s.ante === 1 && s.blind === 'small') record('shop', s)
    s = shopBot(s, rng)
  }
  return s
}
if (process.argv[1]?.endsWith('proof.ts')) {
  const result = proof(425, true)
  console.log('seed=425', result.phase, 'actions=' + result.actions.length)
  if (result.phase !== 'won') throw Error('victory regression')
}
