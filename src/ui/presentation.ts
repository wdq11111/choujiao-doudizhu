import { applyRunAction, type RunState, type RunAction } from '../engine/run'
import { slotName, type Slot } from '../engine/jokers'
import type { ScoreStep } from '../engine/score'
import type { Prefs } from './storage'
import type { cues } from './audio'

export function timeline(steps: ScoreStep[], slots: Slot[]) {
  let chips = 0,
    mult = 0
  return steps.map((x, i) => {
    const before = [chips, mult]
    chips += x.chips ?? 0
    mult = x.setMult ?? (mult + (x.addMult ?? 0)) * (x.xMult ?? 1)
    const sources = x.source.replace(/^(压制|收官)·/, '').split(' / ')
    const hit = slots.flatMap((s, i) => (sources.includes(slotName(s)) ? [i] : []))
    const label = x.xMult ? '×' + x.xMult : x.chips ? '+' + x.chips : '+' + x.addMult
    return { before, chips, mult, source: x.source, hit, label, i }
  })
}
export type Frame = ReturnType<typeof timeline>[number]
export function present(s: RunState, a: RunAction, speed: Prefs['speed']) {
  const state = applyRunAction(s, a)
  const sounds: (keyof typeof cues)[] = []
  const play = a.type === 'round' && a.action.type === 'play' ? state.round!.log.at(-1) : undefined
  if (a.type === 'buy') sounds.push('buy')
  if (play?.combo) {
    const bomb = ['bomb', 'rocket'].includes(play.combo.type)
    sounds.push(bomb ? 'bomb' : s.round?.lastPlay ? 'beat' : 'play')
  }
  const frames = play?.score ? timeline(play.score.steps, state.round!.slots) : []
  if (!speed && frames.some((f) => f.hit.length)) sounds.push('joker')
  if (s.phase === 'round' && state.phase !== 'round')
    sounds.push(state.phase === 'lost' ? 'fail' : 'clear')
  return { state, sounds, frames: speed ? frames : [], play: speed ? play : undefined }
}
