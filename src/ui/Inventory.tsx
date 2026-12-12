import type { Frame } from './presentation'
import React, { useRef, useState, useEffect } from 'react'
import { jokers, slotName, type JokerId } from '../engine/jokers'
import { cost, upgrades, type Item, type Seal } from '../engine/consumables'
import { sellPrice } from '../engine/economy'
import { deck } from '../engine/cards'
import { finished, type RunState, type RunAction } from '../engine/run'
import { art } from './artwork'
import { Icon } from './Art'
import { names, pip, face } from './Board'

export type Props = { s: RunState; send: (a: RunAction) => void }
export const sealNames: Record<Seal, string> = {
  red: '朱印',
  gold: '金印',
  jade: '玉印',
  wild: '百搭印',
}
const help = {
  red: '打出时加 3 倍率',
  gold: '打出时立即得 2 铜钱',
  jade: '打出时加 25 筹码',
  wild: '可当作 3 至 2 中的任意点数，取最高分合法解读',
}
export function itemName(x: Item) {
  return x.kind === 'book' ? '秘籍·' + names[x.type] : sealNames[x.type]
}
export function itemHelp(x: Item) {
  if (x.kind === 'seal') return help[x.type]
  const [chips, mult] = upgrades[x.type]
  return names[x.type] + '本次挑战升一级，+' + chips + ' 筹码，+' + mult + ' 倍率'
}
export function Artwork({ id }: { id: JokerId }) {
  const j = jokers[id]
  return (
    <div className={'artwork ' + j.rarity}>
      <img loading="lazy" decoding="async" alt={j.name} src={art[id]} />
      <span className="rarity">{j.rarity}</span>
      <div>
        <h3>{j.name}</h3>
        <p>{j.desc}</p>
      </div>
    </div>
  )
}
export function ItemArt({ item }: { item: Item }) {
  return (
    <div className={'itemart ' + item.kind}>
      {item.kind === 'book' ? (
        <div className="volume">
          <b>{names[item.type]}谱</b>
        </div>
      ) : (
        <div className={'wax ' + item.type}>{sealNames[item.type]}</div>
      )}
      <div>
        <h3>{itemName(item)}</h3>
        <p>{itemHelp(item)}</p>
      </div>
    </div>
  )
}
export function Modal({ close, children }: { close: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])
  return (
    <div className="veil" onClick={close}>
      <section
        className="pop"
        role="dialog"
        aria-label="游戏面板"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="dismiss" aria-label="关闭" onClick={close}>
          <Icon kind="close" />
        </button>
        {children}
      </section>
    </div>
  )
}
export function Inventory({ s, send, frame }: Props & { frame?: Frame }) {
  const [focus, set] = useState<{ group: 'joker' | 'item'; index: number } | null>(null)
  const [picking, pick] = useState(false)
  const drag = useRef<{ x: number; y: number; i: number } | null>(null)
  const [over, mark] = useState<number | null>(null)
  const ignore = useRef(false)
  const idx = focus?.index ?? -1
  const id = focus?.group === 'joker' ? s.jokers[idx] : undefined
  const item = focus?.group === 'item' ? s.items[idx] : undefined
  const canUse = s.phase === 'select' || s.phase === 'shop'
  const slot = (i: number) => (s.phase === 'round' ? s.round?.slots[i] : undefined)
  const close = () => {
    set(null)
    pick(false)
  }
  function act(a: RunAction) {
    close()
    send(a)
  }
  function dst(x: number, y: number) {
    const b = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]')
    return b && Number(b.dataset.slot) < s.jokers.length ? Number(b.dataset.slot) : null
  }
  function cancel() {
    mark(null)
    drag.current = null
  }
  return (
    <>
      <section className="rack">
        <div className="collection">
          <label>
            丑角 <small>{s.jokers.length}/5</small>
          </label>
          {Array.from({ length: 5 }, (_, i) => {
            const j = s.jokers[i],
              copy = slot(i)
            const name = copy ? slotName(copy) : j && jokers[j].name
            const text = j
              ? name +
                ' · ' +
                jokers[copy?.effect ?? j].desc +
                (copy?.effect === 'J05' ? '（已过 ' + s.round!.farmerPasses + ' 次）' : '')
              : ''
            return (
              <button
                className={
                  'slot ' +
                  (frame?.hit.includes(i) ? 'trigger ' : '') +
                  (j ? jokers[j].rarity : 'empty') +
                  (over === i ? ' dest' : '')
                }
                key={i}
                disabled={!j}
                data-slot={i}
                aria-label={name || '空丑角位'}
                data-tip={text}
                onPointerDown={(e) => {
                  ignore.current = false
                  if (!j || finished(s)) return
                  drag.current = { i, x: e.clientX, y: e.clientY }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e) => {
                  const d = drag.current
                  if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) {
                    ignore.current = true
                    mark(dst(e.clientX, e.clientY))
                  }
                }}
                onPointerCancel={cancel}
                onPointerUp={(e) => {
                  const d = drag.current,
                    t = dst(e.clientX, e.clientY)
                  cancel()
                  if (d && ignore.current && t !== null && t !== d.i)
                    send({ type: 'move', from: d.i, to: t })
                }}
                onClick={(e) => {
                  if (e.detail && ignore.current) {
                    ignore.current = false
                    return
                  }
                  set({ group: 'joker', index: i })
                }}
              >
                {j ? (
                  <>
                    <img loading="lazy" decoding="async" alt="" draggable={false} src={art[j]} />
                    <span>{jokers[j].name}</span>
                    {frame?.hit.includes(i) && (
                      <b className="spark" key={frame.i}>
                        {frame.label}
                      </b>
                    )}
                  </>
                ) : (
                  <i>◇</i>
                )}
              </button>
            )
          })}
        </div>
        <div className="collection bag">
          <label>
            行囊 <small>{s.items.length}/2</small>
          </label>
          {Array.from({ length: 2 }, (_, i) => {
            const x = s.items[i]
            return (
              <button
                key={i}
                disabled={!x}
                className={'slot ' + (x ? x.kind : 'empty')}
                onClick={() => set({ group: 'item', index: i })}
                data-tip={x ? itemHelp(x) : ''}
              >
                {x ? itemName(x) : <i>◇</i>}
              </button>
            )
          })}
        </div>
      </section>
      {focus && (id || item) && (
        <Modal close={close}>
          {id && (
            <>
              <Artwork id={id} />
              {slot(idx)?.id === 'J15' && <p>本局 · {slotName(slot(idx)!)}</p>}
              {!finished(s) && (
                <div className="popbuttons">
                  {[-1, 1].map((d) => (
                    <button
                      key={d}
                      disabled={!s.jokers[idx + d]}
                      onClick={() => {
                        send({ type: 'move', from: idx, to: idx + d })
                        set({ ...focus, index: idx + d })
                      }}
                    >
                      {d < 0 ? '← 左移' : '右移 →'}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {item && !picking && (
            <>
              <ItemArt item={item} />
              <button
                className="primary"
                disabled={!canUse}
                onClick={() => (item.kind === 'book' ? act({ type: 'use', index: idx }) : pick(true))}
              >
                {canUse ? (item.kind === 'book' ? '研习秘籍' : '选择盖印牌') : '选关或商店可用'}
              </button>
            </>
          )}
          {item && picking && (
            <>
              <h2>{itemName(item)} · 选择一张牌</h2>
              <p>盖印会覆盖原有印记，持续至本次挑战结束。</p>
              <div className="deck">
                {deck().map((c) => (
                  <button
                    key={c.id}
                    data-seal-id={c.id}
                    className={c.suit === 'D' || c.suit === 'H' || c.id === 'RJ' ? 'scarlet' : ''}
                    onClick={() => act({ type: 'use', index: idx, cardId: c.id })}
                  >
                    {pip[c.suit]}
                    {face[c.rank]}
                    <small>{s.seals[c.id] && sealNames[s.seals[c.id]]}</small>
                  </button>
                ))}
              </div>
            </>
          )}
          {s.phase === 'shop' && !picking && (
            <button className="sell" onClick={() => act({ type: 'sell', ...focus })}>
              卖出 · +{sellPrice(id ? jokers[id].price : cost(item!))} 铜钱
            </button>
          )}
        </Modal>
      )}
    </>
  )
}
