import type { JokerId } from '../src/engine/jokers'
import { batch } from './balance'
import type { Strategy } from './player-v2'
batch(
  Number(process.argv[2]),
  process.argv[3] as Strategy,
  Number(process.argv[4]),
  process.argv[5] as JokerId | undefined,
)
