import { spawn } from 'node:child_process'
import { strategies, type summarize } from './balance'
import { jokerIds, jokers, type JokerId } from '../src/engine/jokers'
import { bosses } from '../src/engine/boss'
import { mkdirSync, writeFileSync } from 'node:fs'
const i = process.argv.indexOf('--runs')
if (process.argv.includes('--games')) await import('./single')
else {
  const n = i < 0 ? 1000 : Number(process.argv[i + 1])
  if (!Number.isSafeInteger(n) || n <= 0) throw Error('bad count')
  type Result = ReturnType<typeof summarize> & { plays: number; illegal: number; exceptions: number }
  const gifts = process.argv.includes('--gifts')
  const j = process.argv.indexOf('--offset')
  const offset = j < 0 ? (gifts ? 60000 : 0) : Number(process.argv[j + 1])
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(offset + n))
    throw Error('bad offset')
  if (gifts && (offset !== 60000 || n !== 1000))
    throw Error('gift protocol requires seeds 60001..61000')
  console.log('seeds', offset + 1, '..', offset + n)
  const task = (policy: (typeof strategies)[number], gift?: JokerId) =>
    new Promise<Result>((resolve, reject) => {
      const job = spawn(
        process.execPath,
        [
          '--import',
          'tsx',
          'scripts/worker.ts',
          String(n),
          policy,
          String(offset),
          ...(gift ? [gift] : []),
        ],
        { stdio: ['ignore', 'pipe', 'inherit'] },
      )
      let out = ''
      job.stdout.on('data', (x) => (out += x))
      job.on('error', reject)
      job.on('close', (code) => {
        if (code) reject(Error('simulation failed ' + policy))
        else resolve(JSON.parse(out))
      })
    })
  mkdirSync('evidence/balance', { recursive: true })
  if (gifts) {
    const results: Result[] = []
    const ids = [undefined, ...jokerIds]
    let next = 0
    async function worker() {
      while (next < ids.length) {
        const k = next++
        results[k] = await task('random', ids[k])
        console.log('completed', ids[k] ?? 'baseline', results[k].wins)
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    writeFileSync('evidence/balance/gifts.json', JSON.stringify(results, null, 2))
    for (const [k, r] of results.entries()) {
      const diff = (100 * (r.wins - results[0].wins)) / n
      console.log(
        k ? ids[k] + ' ' + jokers[ids[k]!].name : 'baseline',
        r.percent[7] + '%',
        diff + 'pp',
        diff > 10 || diff < -5 ? 'FLAG' : '',
        'exceptions=' + r.exceptions,
        'illegal=' + r.illegal,
      )
    }
  } else {
    const rows = await Promise.all(strategies.map((p) => task(p)))
    writeFileSync('evidence/balance/results-' + offset + '.json', JSON.stringify(rows, null, 2))
    for (const r of rows) {
      console.log(
        r.policy,
        'runs=' + r.n,
        'exceptions=' + r.exceptions,
        'illegal=' + r.illegal,
        'checked=' + r.plays,
        'wins=' + r.wins,
      )
      console.log('ante cumulative %', r.percent.join(' | '))
    }
    console.log('boss % (passed/entered) | nobuy | random | greedy')
    for (const k of Object.keys(bosses))
      console.log(
        k,
        rows
          .map((r) => {
            const b = r.boss[k]
            return (b.percent ?? '—') + ' (' + b.passed + '/' + b.n + ')'
          })
          .join(' | '),
      )
  }
}
