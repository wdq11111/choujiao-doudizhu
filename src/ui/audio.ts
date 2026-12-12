// Original Web Audio cues. Frequencies in Hz, onset and duration in seconds.
type Note = [number, number, number, number, OscillatorType]
export const cues = {
  play: [
    [830, 220, 0, 0.066, 'triangle'],
    [310, 120, 0.027, 0.08, 'sine'],
  ],
  beat: [
    [520, 790, 0, 0.08, 'sine'],
    [960, 920, 0.057, 0.13, 'triangle'],
  ],
  bomb: [
    [155, 32, 0, 0.44, 'triangle'],
    [96, 43, 0.015, 0.5, 'sine'],
    [690, 73, 0, 0.12, 'sawtooth'],
  ],
  joker: [
    [1240, 1370, 0, 0.09, 'sine'],
    [1860, 1780, 0.06, 0.19, 'sine'],
  ],
  clear: [
    [392, 392, 0, 0.23, 'triangle'],
    [494, 494, 0.11, 0.24, 'triangle'],
    [587, 587, 0.22, 0.22, 'triangle'],
    [784, 784, 0.32, 0.59, 'sine'],
  ],
  fail: [
    [392, 349, 0, 0.29, 'sine'],
    [311, 294, 0.22, 0.3, 'triangle'],
    [196, 165, 0.45, 0.6, 'sine'],
  ],
  buy: [
    [1470, 1470, 0, 0.13, 'sine'],
    [1960, 1960, 0.085, 0.27, 'sine'],
  ],
} satisfies Record<string, Note[]>
let ctx: AudioContext | undefined, master: GainNode | undefined
export function volume(level: number, mute: boolean) {
  if (master) master.gain.value = mute ? 0 : (level / 100) * 0.28
}
export function unlock(level: number, mute: boolean) {
  try {
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.connect(ctx.destination)
    }
    volume(level, mute)
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch {
    /* Audio may be disabled by the browser. */
  }
}
export function sound(cue: keyof typeof cues) {
  if (!ctx || !master || !master.gain.value) return
  try {
    const now = ctx.currentTime
    for (const [from, to, delay, duration, kind] of cues[cue]) {
      const t = now + delay,
        o = ctx.createOscillator(),
        g = ctx.createGain()
      o.type = kind
      o.frequency.setValueAtTime(from, t)
      o.frequency.exponentialRampToValueAtTime(to, t + duration)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(kind === 'sawtooth' ? 0.1 : 0.65, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(g)
      g.connect(master)
      o.start(t)
      o.stop(t + duration + 0.02)
    }
  } catch {
    /* Failure of a cue must never affect a move. */
  }
}
