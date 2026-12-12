import { useRef, type PointerEvent } from 'react'
import type { Card } from '../engine/cards'
export function useSwipe(cards: Card[], selected: string[], select: (v: string[]) => void) {
  const drag = useRef<{
    id: number
    start: number
    initial: string[]
    add: boolean
    last: number
  } | null>(null)
  const moved = useRef(false)
  function move(e: PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-id]')
    const i = cards.findIndex((x) => x.id === el?.dataset.id)
    if (i < 0 || i === d.last) return
    moved.current = true
    d.last = i
    const ids = new Set(d.initial)
    for (const c of cards.slice(Math.min(i, d.start), Math.max(i, d.start) + 1)) {
      if (d.add) ids.add(c.id)
      else ids.delete(c.id)
    }
    select([...ids])
  }
  return {
    moved,
    events: {
      onPointerDown(e: PointerEvent<HTMLElement>) {
        if (!e.isPrimary || e.button !== 0) return
        moved.current = false
        const el = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-id]')
        if (!el || el.disabled) return
        const start = cards.findIndex((x) => x.id === el.dataset.id)
        if (start < 0) return
        drag.current = {
          id: e.pointerId,
          start,
          last: start,
          initial: selected,
          add: !selected.includes(cards[start].id),
        }
        el.setPointerCapture(e.pointerId)
      },
      onPointerMove: move,
      onPointerUp(e: PointerEvent<HTMLElement>) {
        move(e)
        drag.current = null
      },
      onPointerCancel() {
        drag.current = null
      },
    },
  }
}
