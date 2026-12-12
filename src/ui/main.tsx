import {Felt} from './Felt'
import React, { useState, useCallback, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { finished, type RunAction } from '../engine/run'
import { blinds, stageTarget, type Blind } from '../engine/economy'
import { bosses } from '../engine/boss'
import { rerollPrice } from '../engine/shop'
import { jokers, params, paramName } from '../engine/jokers'
import { cost } from '../engine/consumables'
import type { Action } from '../engine/round'
import { clearSave, saveRun } from '../engine/save'
import { boot, freshRun, storage, unavailable } from './storage'
import { art,introArt } from './artwork'
import { Mask, Icon } from './Art'
import { Inventory, Artwork, ItemArt, Modal, sealNames, itemName, type Props } from './Inventory'
import { Board, History, names } from './Board'
import './style.css'
import './run.css'
import './rc.css'
import { Guide, Settings, Almanac } from './Guide'
import { writable, readPrefs, type Prefs } from './storage'
import { present } from './presentation'
import { useMotion } from './Motion'
import { volume, sound, unlock } from './audio'
const labels: Record<Blind, string> = { small: '小场', big: '大场', boss: '擂台' }
function Intro({ start }: { start: () => void }) {
  return (
    <div className="intro">
      <div className="fan">
        {(['J04', 'J01', 'back', 'J05', 'J03'] as const).map((id, i) => (
          <img
            key={id}
            src={introArt[id]}
            alt=""
            style={{
              transform: 'translate(-50%,-50%) rotate(' + (i - 2) * 13 + 'deg)',
              zIndex: 3 - Math.abs(i - 2),
            }}
          />
        ))}
      </div>
      <h2>丑角斗地主</h2>
      <div className="caption">八重底注 · 二十四场牌局</div>
      <p>
        你是地主。每手按筹码 × 倍率计分，任意一家出完即结算。
        <br />
        达标即可过关，攒铜钱、请丑角，打下最后一场擂台。
      </p>
      <button className="primary" onClick={start}>
        开始挑战 <Icon kind="start" />
      </button>
    </div>
  )
}
function SceneSymbol({ b }: { b: Blind }) {
  if (b === 'boss') return <Mask side="red" />
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
      {b === 'small' ? (
        <>
          <path fill="#8a3725" d="M12 42L32 24H68L88 42V71L69 84H31L12 71Z" />
          <ellipse cx="50" cy="38" rx="38" ry="21" fill="#dfba77" />
          <ellipse cx="50" cy="38" rx="31" ry="15" stroke="#8a3725" />
          <path
            d="M26 55V79M74 55V79M50 59V84M13 63Q50 86 87 63M17 10L43 38M83 10L57 38"
            strokeWidth="4"
          />
          <circle cx="43" cy="38" r="4" fill="#8a3725" />
          <circle cx="57" cy="38" r="4" fill="#8a3725" />
        </>
      ) : (
        <>
          <path fill="#8c3a2b" d="M4 43 Q50-11 96 43L70 64Q50 45 30 64Z" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} transform={'rotate(' + (i - 4) * 12 + ' 50 82)'} d="M50 22V88" />
          ))}
          <path d="M11 50 Q50 3 89 50M18 56 Q50 18 82 56" strokeWidth="2" />
          <circle cx="50" cy="82" r="5" fill="#fbce75" />
        </>
      )}
    </svg>
  )
}
function Select({ s, send }: Props) {
  const boss = bosses[s.bosses[s.ante - 1]]
  return (
    <div className="scene">
      <div className="caption">第 {s.ante} 底注 · 共 8 底注</div>
      <h2>选 择 场 次</h2>
      <div className="stages">
        {blinds.map((b, i) => {
          const current = b === s.blind,
            done = i < blinds.indexOf(s.blind)
          return (
            <div
              key={b}
              className={'ticket ' + b + (current ? ' current' : '') + (done ? ' done' : '')}
            >
              <span className="ordinal">第 {['一', '二', '三'][i]} 场</span>
              <SceneSymbol b={b} />
              <h3>{labels[b]}</h3>
              <div className="goal">
                <small>目标</small> <b>{stageTarget(s.ante, b)}</b> 分
              </div>
              <p>
                {b === 'boss' ? (
                  <>
                    <strong>{boss[0]}</strong>　{boss[1]}
                  </>
                ) : (
                  '过关奖励　+' + (i + 3) + ' 铜钱'
                )}
              </p>
              {current ? (
                <div className="options">
                  <button className="primary" onClick={() => send({ type: 'enter' })}>
                    进入{labels[b]} <Icon kind="start" />
                  </button>
                  {b !== 'boss' && (
                    <button disabled={s.items.length >= 2} onClick={() => send({ type: 'skip' })}>
                      {s.items.length >= 2 ? '行囊已满，无法跳过' : '跳过 · 获随机消耗品'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="wait">{done ? '已结束' : b === 'boss' ? '不可跳过' : '尚未开启'}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
function Shop({ s, send }: Props) {
  const shop = s.shop!,
    price = rerollPrice(shop)
  return (
    <div className="scene market">
      <div className="caption">
        第 {s.ante} 底注 · {labels[s.blind]}过关
      </div>
      <h2>戏 班 商 店</h2>
      <div className="shelf">
        {[...shop.shelf, ...shop.items].map((x, i) => {
          const group = i < 2 ? 'joker' : 'item'
          const price = x ? (typeof x === 'string' ? jokers[x].price : cost(x)) : 0
          const full = group === 'joker' ? s.jokers.length >= 5 : s.items.length >= 2
          return (
            <div key={i} className="offer">
              {x ? (
                typeof x === 'string' ? (
                  <Artwork id={x} />
                ) : (
                  <ItemArt item={x} />
                )
              ) : (
                <div className="sold">
                  <img loading="lazy" alt="" src={art.back} />
                  <span>售 罄</span>
                </div>
              )}
              <button
                className="purchase"
                data-buy={i}
                disabled={!x || full || price > s.money}
                onClick={() => send({ type: 'buy', group, index: i % 2 })}
              >
                {!x
                  ? '已售出'
                  : (full ? '栏位已满' : price > s.money ? '余额不足' : '购买') +
                    ' · ' +
                    price +
                    ' 铜钱'}
              </button>
            </div>
          )
        })}
      </div>
      <div className="actions">
        <button
          className="secondary"
          disabled={price > s.money}
          onClick={() => send({ type: 'reroll' })}
        >
          <Icon kind="restart" />
          刷新丑角 · {price} 铜钱
        </button>
        <button className="primary" onClick={() => send({ type: 'leave' })}>
          下一关 <Icon kind="start" />
        </button>
      </div>
      <p className="subnote">点击上方已持有的牌可卖出或使用。刷新只更换两张丑角牌。</p>
    </div>
  )
}
function Outcome({ s, send, again }: Props & { again: () => void }) {
  const r = s.round!,
    p = s.payout
  return (
    <div className="scene outcome">
      <div className="panel">
        <Mask side={p ? 'gold' : 'blue'} />
        <div className="caption">
          第 {s.ante} 底注 · {labels[s.blind]}
        </div>
        <h2>{s.phase === 'won' ? '八擂全胜' : s.phase === 'lost' ? '挑战失败' : '顺利过关'}</h2>
        <div className="numbers">
          <strong>{r.score}</strong> / {r.target}
        </div>
        <p>
          {r.winner === 'player' ? '地主' : r.winner === 'farmerA' ? '农民 A' : '农民 B'}先出完　·　
          {r.spring
            ? paramName(r.slots, 'spring', '春天') + ' ×' + params(r.slots).spring
            : '未触发春天'}
        </p>
        {p ? (
          <div className="ledger">
            {[
              ['过关', p.base],
              ['地主先出完', p.win],
              ['春天', p.spring],
              ['剩余换牌', p.swaps],
              ['利息（结算前 ' + p.before + ' 枚）', p.interest],
            ].map(([key, n]) => (
              <div key={key}>
                {key}
                <b>+{n}</b>
              </div>
            ))}
            <div>
              本局结算　{p.before} → {p.after} 铜钱<b>+{p.income}</b>
            </div>
          </div>
        ) : (
          <p className="miss">差 {r.target - r.score} 分达标，本次挑战结束。</p>
        )}
        {r.goldEarned > 0 && <p>金印已即时入账 {r.goldEarned} 枚</p>}
        {finished(s) ? (
          <button className="primary" onClick={again}>
            再来一次 <Icon kind="restart" />
          </button>
        ) : (
          <button className="primary" onClick={() => send({ type: 'shop' })}>
            进入商店 <Icon kind="start" />
          </button>
        )}
      </div>
    </div>
  )
}
function App() {
  const [init] = useState(boot)
  const [p, setPrefs] = useState(readPrefs)
  const [offline, setOffline] = useState(() => !writable())
  const motion = useMotion(p.speed)
  function prefs(next: Prefs) {
    setPrefs(next)
    volume(next.volume, next.mute)
    try {
      storage.set('ddz-ui', JSON.stringify(next))
    } catch {
      setOffline(true)
    }
  }
  const [guide, teach] = useState(!p.taught)
  function closeGuide() {
    teach(false)
    prefs({ ...p, taught: true })
  }
  const [s, update] = useState(init.state),
    [intro, setIntro] = useState(init.intro)
  const [notice, warn] = useState(init.notice)
  const [dialog, show] = useState<'' | 'history' | 'restart' | 'info' | 'settings'>('')
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => warn(''), 4200)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show('')
    }
    addEventListener('keydown', escape)
    return () => removeEventListener('keydown', escape)
  }, [])
  const send = useCallback(
    (a: RunAction) => {
      try {
        const event = present(s, a, p.speed)
        const n = event.state
        motion.animate(a.type === 'shop' || a.type === 'enter' ? undefined : event)
        event.sounds.forEach(sound)
        if (!saveRun(storage, n)) setOffline(true)
        else if (a.type === 'skip')
          warn('跳过' + labels[s.blind] + '，获得' + itemName(n.items.at(-1)!))
        else if (a.type === 'use') warn('已使用' + itemName(s.items[a.index]))
        update(n)
      } catch (e) {
        warn(e instanceof Error ? e.message : '操作无效')
      }
    },
    [s, p.speed],
  )
  const dispatch = useCallback((a: Action) => send({ type: 'round', action: a }), [send])
  function restart() {
    motion.animate()
    if (!clearSave(storage)) setOffline(true)
    warn('')
    show('')
    update(freshRun())
    setIntro(true)
  }
  const props = { s, send }
  const active = s.phase === 'round'
  return (
    <main
      data-speed={p.speed}
      style={{ '--pace': 1 / (p.speed || 1) } as React.CSSProperties}
      onClickCapture={() => unlock(p.volume, p.mute)}
      className={'game ' + (intro ? 'opening' : s.phase)}
    >
      <header>
        <div className="brand">
          <Mask side="red" />
          <h1>丑角斗地主</h1>
        </div>
        <div className="meta">
          <span>
            底注 <b>{s.ante}</b> / 8
          </span>
          <span>
            {labels[s.blind]}
            {s.blind === 'boss' ? ' · ' + bosses[s.bosses[s.ante - 1]][0] : ''}
          </span>
          <span className="purse">
            <i />
            {s.money} 铜钱
          </span>
        </div>
        <div className="tools">
          {s.round && s.phase !== 'shop' && (
            <button onClick={() => show('history')}>
              <Icon kind="log" />
              出牌记录
            </button>
          )}
          <button onClick={() => show('info')}>牌谱</button>
          <button onClick={() => show('settings')}>设置</button>
          {!intro && (
            <button onClick={() => (finished(s) ? restart() : show('restart'))}>
              <Icon kind="restart" />
              重开
            </button>
          )}
        </div>
      </header>
      <Inventory {...props} frame={motion.frame} />
      {motion.overlay}
      {offline && (
        <div className="offline" role="status">
          {unavailable}
        </div>
      )}
      {guide && <Guide close={closeGuide} />}
      {dialog === 'settings' && (
        <Settings
          p={p}
          set={prefs}
          close={() => show('')}
          teach={() => {
            show('')
            teach(true)
          }}
        />
      )}
      {notice && notice !== unavailable && (
        <button className="toast" role="status" onClick={() => warn('')}>
          {notice}
          <Icon kind="close" />
        </button>
      )}
      {active ? (
        <Board s={s.round!} dispatch={dispatch} />
      ) : (
        <div className="stage">
          <Felt/>
          {intro ? (
            <Intro
              start={() => {
                if (!saveRun(storage, s)) setOffline(true)
                setIntro(false)
              }}
            />
          ) : s.phase === 'select' ? (
            <Select {...props} />
          ) : s.phase === 'shop' ? (
            <Shop {...props} />
          ) : (
            <Outcome {...props} again={restart} />
          )}
        </div>
      )}
      <footer>
        种子 {s.runSeed}
        {active ? '　·　局种子 ' + s.round!.seed : ''}
        {!intro && !finished(s) && s.jokers.length > 1 ? '　·　拖动丑角调整生效顺序' : ''}
      </footer>
      {dialog === 'history' && s.round && <History s={s.round} close={() => show('')} />}
      {dialog === 'restart' && (
        <Modal close={() => show('')}>
          <h2>放弃本次挑战？</h2>
          <p>重开会清空当前进度。</p>
          <button className="secondary" onClick={restart}>
            确认重开
          </button>
        </Modal>
      )}
      {dialog === 'info' && (
        <Modal close={() => show('')}>
          <h2>牌谱</h2>
          <p>
            每手得分为筹码 × 倍率，向下取整。压制加 2 倍率，收官倍率翻倍。丑角按从左到右的顺序生效。
          </p>
          <p>有人出完即结算。分数达标即可过关，先出完另奖铜钱。</p>
          <h3>擂台 · {bosses[s.bosses[s.ante - 1]][0]}</h3>
          <p>{bosses[s.bosses[s.ante - 1]][1]}</p>
          <h3>已研习秘籍</h3>
          <p>
            {Object.entries(s.levels)
              .map(([k, n]) => names[k as keyof typeof names] + ' Lv.' + n)
              .join('　') || '无'}
          </p>
          <h3>已盖印记</h3>
          <p>
            {Object.entries(s.seals)
              .map(([k, v]) => k + ' · ' + sealNames[v])
              .join('　') || '无'}
          </p>
          <Almanac />
        </Modal>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
