import { applyAction, createRound } from '../src/engine/round'
import { aiChoose, botChoose } from '../src/engine/ai'
import { detectCombo } from '../src/engine/combo'
import { canBeat } from '../src/engine/beat'

const i = process.argv.indexOf('--games')
const games = i < 0 ? 1000 : Number(process.argv[i + 1])
if (!Number.isSafeInteger(games) || games < 1) throw Error('invalid --games')
let done = 0,
  wins = 0,
  total = 0,
  pass = 0,
  errors = 0,
  illegal = 0,
  longest = 0,
  slow = 0,
  checked = 0
for (let seed = 1; seed <= games; seed++) {
  try {
    let s = applyAction(createRound(seed), { type: 'start' })
    while (s.phase === 'play' && s.actions.length < 200) {
      const seat = s.turn
      const move = seat === 'player' ? botChoose(s) : aiChoose(s, seat)
      if (move === 'pass') {
        if (!s.lastPlay) {
          illegal++
          throw Error('pass on lead')
        }
        s = applyAction(s, { type: 'pass', seat })
      } else {
        const c = detectCombo(move, s.rules, seat === 'player')
        if (
          !c ||
          !canBeat(s.lastPlay?.combo ?? null, c) ||
          !move.every((card) => s.hands[seat].some((x) => x.id === card.id))
        ) {
          illegal++
          throw Error('illegal play')
        }
        checked++
        s = applyAction(s, { type: 'play', seat, ids: move.map((c) => c.id) })
      }
    }
    if (s.phase !== 'over') {
      slow++
      continue
    }
    longest = Math.max(longest, s.actions.length)
    done++
    wins += Number(s.winner === 'player')
    total += s.score
    pass += Number(s.score >= 300)
  } catch (e) {
    errors++
    console.error('seed', seed, e)
  }
}
console.log(
  'seeds 1..' + games,
  'completed=' + done,
  'exceptions=' + errors,
  'illegal=' + illegal,
  'checked=' + checked,
)
console.log(
  'maxSteps=' + longest,
  'over200=' + slow,
  'playerFirst=' + ((wins / done) * 100).toFixed(2) + '%',
  'meanScore=' + (total / done).toFixed(2),
  'score>=300: ' + ((pass / done) * 100).toFixed(2) + '%',
)
if (done !== games || errors || illegal) process.exitCode = 1
