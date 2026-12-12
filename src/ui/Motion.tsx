import React, { useEffect, useState } from 'react'
import { SmallCards } from './Board'
import { sound } from './audio'
import type { Frame, present } from './presentation'
type Event = ReturnType<typeof present>
function Roll({ from, to, ms }: { from: number; to: number; ms: number }) {
  const [n, show] = useState(from)
  useEffect(() => {
    let key = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / ms))
      show(p >= 1 ? to : Math.round(from + (to - from) * p))
      if (p < 1) key = requestAnimationFrame(tick)
    }
    key = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(key)
  }, [from, to, ms])
  return <>{n}</>
}
export function useMotion(speed: number) {
  const [list, queue] = useState<Frame[]>([])
  const [frame, set] = useState<Frame>()
  const [complete, finish] = useState(false)
  const [flight, fly] = useState<Event['play']>()
  const [index, key] = useState(0)
  function animate(event?: Event) {
    if (!event || event.play) {
      fly(event?.play)
      key((i) => i + 1)
    }
    if (!event || event.frames.length) queue(event?.frames ?? [])
  }
  useEffect(() => {
    if (!speed) {
      set(undefined)
      queue([])
      fly(undefined)
    }
  }, [speed])
  useEffect(() => {
    if (!speed || !list.length) {
      set(undefined)
      return
    }
    const timers = list.map((f, i) =>
      setTimeout(
        () => {
          finish(false)
          set(f)
          if (f.hit.length) sound('joker')
        },
        (130 + 230 * i) / speed,
      ),
    )
    timers.push(setTimeout(() => finish(true), (100 + 230 * list.length) / speed))
    timers.push(
      setTimeout(
        () => {
          set(undefined)
          queue([])
        },
        (390 + 230 * list.length) / speed,
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [list, speed])
  const overlay = !!speed && (
    <>
      {flight?.combo && (
        <div
          aria-hidden="true"
          key={'play' + index}
          className={'flight ' + flight.seat}
          onAnimationEnd={() => fly(undefined)}
        >
          <SmallCards cards={flight.combo.cards} />
        </div>
      )}
      {frame && (
        <div className="tally" key={'score' + frame.i} aria-hidden="true">
          <small>{frame.source}</small>
          <b>
            <Roll from={frame.before[0]} to={frame.chips} ms={160 / speed} />
          </b>{' '}
          筹码 ×{' '}
          <b>
            <Roll from={frame.before[1]} to={frame.mult} ms={160 / speed} />
          </b>{' '}
          倍率
          {complete && frame.i === list.length - 1 && (
            <strong> +{Math.floor(frame.chips * frame.mult)}</strong>
          )}
        </div>
      )}
    </>
  )
  return { animate, frame: speed ? frame : undefined, overlay }
}
