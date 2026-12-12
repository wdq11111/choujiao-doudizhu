import {Felt} from './Felt'
import { useSwipe } from './swipe'
import { params } from '../engine/jokers'
import React, { useCallback, useEffect, useState, type CSSProperties } from 'react'
import type { Card, Seat } from '../engine/cards'
import { type HandType } from '../engine/combo'
import { canBeat } from '../engine/beat'
import { aiChoose } from '../engine/ai'
import { playerCombo, preview, type Action, type RoundState } from '../engine/round'
import type { ScoreResult } from '../engine/score'
import { Mask, Icon } from './Art'

export const face = [
  '',
  '',
  '',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
  '2',
  '小王',
  '大王',
]
export const pip = { S: '♠', H: '♥', C: '♣', D: '♦', X: '' }
export const suit = { S: '黑桃', H: '红桃', C: '梅花', D: '方块', X: '' }
const seats: Record<Seat, string> = { player: '地主', farmerA: '农民 A', farmerB: '农民 B' }
export const names: Record<HandType, string> = {
  single: '单张',
  pair: '对子',
  trio: '三张',
  trio1: '三带一',
  trio2: '三带二',
  straight: '顺子',
  pairStraight: '连对',
  plane: '飞机',
  plane1: '飞机带单',
  plane2: '飞机带对',
  four2: '四带两单',
  four22: '四带两对',
  bomb: '炸弹',
  rocket: '王炸',
}
const red = (c: Card) => c.suit === 'H' || c.suit === 'D' || c.id === 'RJ'
function Face({ card: c }: { card: Card }) {
  return (
    <span className={'face ' + (red(c) ? 'red ' : '') + (c.suit === 'X' ? 'king' : '')}>
      <span className="index">
        <b>{face[c.rank]}</b>
        <i>{pip[c.suit]}</i>
      </span>
      <span className="centerpip">
        {c.suit === 'X' ? <Mask side={red(c) ? 'red' : 'blue'} /> : pip[c.suit]}
      </span>
    </span>
  )
}
export function SmallCards({ cards }: { cards: Card[] }) {
  return (
    <div className="smallcards" style={{ '--count': cards.length } as CSSProperties}>
      {cards.map((c) => (
        <Face key={c.id} card={c} />
      ))}
    </div>
  )
}
function Steps({ score }: { score: ScoreResult }) {
  return (
    <div className="steps">
      {score.steps.map((step, i) => (
        <span key={i}>
          {step.source}
          {step.chips !== undefined ? ' +' + step.chips + ' 筹码' : ''}
          {step.addMult ? ' +' + step.addMult + ' 倍率' : ''}
          {step.xMult ? ' ×' + step.xMult : ''}
          {step.setMult !== undefined ? ' 倍率 → ' + step.setMult : ''}
          {step.coins ? ' +' + step.coins + ' 铜钱' : ''}
        </span>
      ))}
    </div>
  )
}
function Farmer({ s, seat }: { s: RoundState; seat: 'farmerA' | 'farmerB' }) {
  const left = seat === 'farmerB'
  const recent = s.log.filter((x) => x.seat === seat).at(-1)
  const previous = s.log.filter((x) => x.seat === seat && x.combo).at(-1)?.combo
  const active = s.turn === seat && s.phase === 'play'
  return (
    <section className={'farmer ' + (left ? 'left' : 'right') + (active ? ' active' : '')}>
      <div className="person">
        <div className="portrait">
          <Mask side={left ? 'blue' : 'red'} />
        </div>
        <div>
          <h3>{seats[seat]}</h3>
          <div className="remain">
            <Icon kind="cards" />
            <strong data-testid={seat}>{s.hands[seat].length}</strong> 张
          </div>
        </div>
      </div>
      <div className={recent?.combo ? 'latest' : 'latest previous'}>
        {previous && <SmallCards cards={previous.cards} />}
        {recent && (
          <span className="lasttype">
            {recent.combo
              ? names[recent.combo.type]
              : previous
                ? '过 · 上手' + names[previous.type]
                : '过'}
          </span>
        )}
      </div>
    </section>
  )
}
export function History({ s, close }: { s: RoundState; close: () => void }) {
  return (
    <div className="veil drawer" onClick={close}>
      <aside role="dialog" aria-label="出牌记录" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <h2>出牌记录</h2>
          <button aria-label="关闭" onClick={close}>
            <Icon kind="close" />
          </button>
        </div>
        {!s.log.length && <p>还没有出牌</p>}
        <ol>
          {s.log
            .map((l, i) => (
              <li key={i}>
                <div className="row">
                  <span>
                    {String(i + 1).padStart(2, '0')}　{seats[l.seat]} ·{' '}
                    {l.combo ? names[l.combo.type] : '过'}
                  </span>
                  {l.score && <b>+{l.score.total}</b>}
                </div>
                {l.combo && (
                  <div className="historycards">
                    {l.combo.cards.map((c) => (
                      <span key={c.id} className={red(c) ? 'warm' : ''}>
                        {pip[c.suit]}
                        {face[c.rank]}
                      </span>
                    ))}
                  </div>
                )}
                {l.score && (
                  <>
                    <div>
                      {l.score.chips} 筹码 × {l.score.mult} 倍率
                    </div>
                    <Steps score={l.score} />
                  </>
                )}
              </li>
            ))
            .reverse()}
        </ol>
        {s.spring && <p>春天 · 本局总分 ×{params(s.slots).spring}，向下取整</p>}
      </aside>
    </div>
  )
}
export function Board({ s, dispatch }: { s: RoundState; dispatch: (a: Action) => void }) {
  const [selected, select] = useState<string[]>([])

  const [fresh, setFresh] = useState<string[]>([])

  const prep = s.phase === 'prep',
    over = s.phase === 'over',
    own = s.turn === 'player'
  const hand = s.hands.player
  const swipe = useSwipe(hand, selected, select)
  const picked = hand.filter((c) => selected.includes(c.id))
  const c = playerCombo(s, picked)
  const estimate = c && preview(s, c)
  const legal = c && canBeat(s.lastPlay?.combo ?? null, c)
  const swapOk = !!s.swapsLeft && selected.length > 0 && selected.length <= s.rules.maxSwapCards
  const send = useCallback(
    (action: Action) => {
      if (action.type === 'swap') setFresh(hand.map((x) => x.id))
      else setFresh([])
      select([])
      dispatch(action)
    },
    [s, dispatch],
  )
  useEffect(() => {
    if (s.phase !== 'play' || s.turn === 'player') return
    const seat = s.turn
    const timer = setTimeout(() => {
      const move = aiChoose(s, seat)
      send(
        move === 'pass' ? { type: 'pass', seat } : { type: 'play', seat, ids: move.map((x) => x.id) },
      )
    }, 500)
    return () => clearTimeout(timer)
  }, [s, send])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        select([])
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  const status = prep
    ? '准备换牌'
    : over
      ? '本局结束'
      : !own
        ? seats[s.turn] + ' 思考中'
        : s.lastPlay
          ? '轮到你跟牌'
          : '由你领出'
  const last = s.lastPlay
  const scored = s.log.filter((x) => x.score).at(-1)
  const lastAction = s.log.at(-1)
  return (
    <div className="board">
      <Felt/>
      <div className="top">
        <Farmer s={s} seat="farmerB" />
        <section className="bottom">
          <div className="caption">{s.bottom.length ? '底 牌' : '白板 · 无底牌'}</div>
          <div className="bottomcards">
            {s.bottom.map((x) => (
              <Face key={x.id} card={x} />
            ))}
          </div>
        </section>
        <Farmer s={s} seat="farmerA" />
      </div>
      <section className="score" aria-live="polite">
        <div className="caption">{s.score >= s.target ? '已达目标' : '本局得分'}</div>
        <div className="numbers">
          <strong data-testid="score">{s.score}</strong>
          <span>/</span>
          {s.target}
        </div>
        <div className="progress">
          <div style={{ width: Math.min(100, (s.score / s.target) * 100) + '%' }} />
        </div>
        <div className="scoreinfo">
          {prep ? (
            '本局达到 ' + s.target + ' 分即可过关'
          ) : last ? (
            <>
              {seats[last.seat]} · {names[last.combo.type]}　
              {last.combo.cards.map((x) => face[x.rank]).join(' ')}
              {last.seat === 'player' && scored?.score && <b> +{scored.score.total}</b>}
            </>
          ) : lastAction ? (
            '两家已过，重新领出'
          ) : (
            '地主先出牌'
          )}
        </div>
      </section>
      <div className="line">
        <div className="identity">
          <Icon kind="crown" />
          地主 <small>你</small>
          <span>{hand.length} 张</span>
        </div>
        <div className="status" data-testid="status">
          {status}
        </div>
        <button disabled={!selected.length} onClick={() => select([])}>
          {selected.length ? '取消选择 (' + selected.length + ')' : '未选牌'}
        </button>
      </div>
      <section
        {...swipe.events}
        className={prep ? 'hand deal' : 'hand'}
        aria-label="我的手牌"
        style={{ '--n': hand.length } as CSSProperties}
      >
        {hand.map((x, i) => {
          const chosen = selected.includes(x.id)
          const pos = (i - (hand.length - 1) / 2) / 10
          return (
            <button
              key={x.id}
              className={
                'card' +
                (chosen ? ' chosen' : '') +
                (fresh.length && !fresh.includes(x.id) ? ' fresh' : '')
              }
              style={
                {
                  '--index': i,
                  '--angle': pos * 5 + 'deg',
                  '--lift': pos * pos * 19 + 'px',
                } as CSSProperties
              }
              disabled={over || !own}
              aria-pressed={chosen}
              data-id={x.id}
              data-rank={x.rank}
              aria-label={suit[x.suit] + face[x.rank]}
              onClick={(e) => {
                if (e.detail && swipe.moved.current) return
                select(chosen ? selected.filter((id) => id !== x.id) : [...selected, x.id])
              }}
            >
              <Face card={x} />
              {s.seals[x.id] && (
                <span className={'stamp ' + s.seals[x.id]}>
                  {{ gold: '金', red: '朱', jade: '玉', wild: '百' }[s.seals[x.id]]}
                </span>
              )}
              {chosen && (
                <span className="check">
                  <Icon kind="tick" />
                </span>
              )}
            </button>
          )
        })}
      </section>
      <div className="preview" aria-live="polite">
        {!selected.length && scored?.score && scored.combo ? (
          <div className="lastscore">
            <div className="formula">
              上手 · {names[scored.combo.type]}　<b>{scored.score.chips}</b> 筹码 ×{' '}
              <b>{scored.score.mult}</b> 倍率 = <strong>{scored.score.total}</strong>
            </div>
            <Steps score={scored.score} />
          </div>
        ) : estimate && c ? (
          <div>
            <div className="formula">
              {names[c.type]}　<b>{estimate.chips}</b> 筹码 × <b>{estimate.mult}</b> 倍率 ={' '}
              <strong>{estimate.total}</strong>
              {!legal && <em>压不过</em>}
              {prep && selected.length > s.rules.maxSwapCards && (
                <em>最多换 {s.rules.maxSwapCards} 张</em>
              )}
            </div>
            <Steps score={estimate} />
            {c.cards.some((x) => s.seals[x.id] === 'wild') && (
              <small>
                百搭印拟作{' '}
                {c.cards
                  .filter((x) => s.seals[x.id] === 'wild')
                  .map((x) => face[x.rank])
                  .join('、')}
              </small>
            )}
          </div>
        ) : (
          <span>
            {over
              ? '本局结算完毕'
              : prep
                ? selected.length > s.rules.maxSwapCards
                  ? '每次最多换 ' + s.rules.maxSwapCards + ' 张'
                  : fresh.length
                    ? '已换入 ' +
                      hand.filter((v) => !fresh.includes(v.id)).length +
                      ' 张牌，金边标记新牌'
                    : !s.rules.swaps
                      ? '禁换 · 本局不能换牌，请直接开始'
                      : '可选 1 至 ' + s.rules.maxSwapCards + ' 张手牌交换，也可直接开始'
                : selected.length
                  ? '无法组成合法牌型'
                  : !own
                    ? '等待农民出牌…'
                    : last
                      ? '请出更大的同型牌、炸弹或王炸'
                      : '点击手牌选择要出的牌'}
          </span>
        )}
      </div>
      <div className="actions">
        {over ? (
          <button className="primary" disabled>
            查看结算
          </button>
        ) : prep ? (
          <>
            <button
              className="secondary"
              disabled={!swapOk}
              onClick={() => send({ type: 'swap', ids: selected })}
            >
              <Icon kind="swap" />
              换牌 <span>剩 {s.swapsLeft} 次</span>
            </button>
            <button className="primary" onClick={() => send({ type: 'start' })}>
              开始
              <Icon kind="start" />
            </button>
          </>
        ) : (
          <>
            <button
              className="secondary"
              disabled={!own || !last}
              onClick={() => send({ type: 'pass', seat: 'player' })}
            >
              过
            </button>
            <button
              className="primary"
              disabled={!own || !legal}
              onClick={() => send({ type: 'play', seat: 'player', ids: selected })}
            >
              出牌
              <Icon kind="start" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
