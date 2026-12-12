import React, { useState } from 'react'
import { base } from '../engine/score'
import { bosses } from '../engine/boss'
import { jokerIds, jokers } from '../engine/jokers'
import { names } from './Board'
import { Modal } from './Inventory'
import { art } from './artwork'
import type { Prefs } from './storage'
const lessons = [
  [
    '选牌出牌',
    '点一下选中，再点取消，也可以滑过多张连选。看完底牌可先换牌。点「开始」后由你领出，跟牌要同型、同张数、点数更大。',
  ],
  [
    '筹码 × 倍率',
    '对子 K 是 30 筹码 × 2 倍率，得 60 分。压过农民再加 2 倍率，收官翻倍。有人出完就结算，达到目标分就能过关。',
  ],
  [
    '逛戏班商店',
    '过关后用铜钱请丑角、买秘籍或印记。拖动丑角能调整生效顺序。每留 5 枚铜钱，下一次过关多得 1 枚利息，最多 5 枚。',
  ],
]
export function Guide({ close }: { close: () => void }) {
  const [i, next] = useState(0)
  return (
    <Modal close={close}>
      <div className="lesson">
        <div className="caption">初上戏台　{i + 1} / 3</div>
        <h2>{lessons[i][0]}</h2>
        <p>{lessons[i][1]}</p>
        <div className="actions">
          <button onClick={close}>跳过引导</button>
          <button className="primary" onClick={() => (i === 2 ? close() : next(i + 1))}>
            {i === 2 ? '知道了' : '下一步'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
export function Settings({
  p,
  set,
  close,
  teach,
}: {
  p: Prefs
  set: (p: Prefs) => void
  close: () => void
  teach: () => void
}) {
  return (
    <Modal close={close}>
      <h2>设置</h2>
      <div className="settings">
        <h3>动画速度</h3>
        <div>
          {([1, 2, 0] as const).map((speed) => (
            <button key={speed} aria-pressed={p.speed === speed} onClick={() => set({ ...p, speed })}>
              {speed ? speed + '×' : '跳过'}
            </button>
          ))}
        </div>
        <label>
          总音量　{p.volume}%
          <input
            type="range"
            min="0"
            max="100"
            value={p.volume}
            onChange={(e) => set({ ...p, volume: Number(e.target.value) })}
          />
        </label>
        <div>
          <button aria-pressed={p.mute} onClick={() => set({ ...p, mute: !p.mute })}>
            {p.mute ? '取消静音' : '静音'}
          </button>
          <button onClick={teach}>重看引导</button>
        </div>
      </div>
    </Modal>
  )
}
export function Almanac() {
  return (
    <div className="almanac">
      <h3>牌型 · 基础计分</h3>
      <table>
        <thead>
          <tr>
            <th>牌型</th>
            <th>筹码</th>
            <th>倍率</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(base).map(([k, [chips, mult]]) => (
            <tr key={k}>
              <td>{names[k as keyof typeof names]}</td>
              <td>{chips}</td>
              <td>×{mult}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        再加每张牌的点数筹码。顺子超过 5 张每张 +10，连对超过 3 对每对 +15，飞机超过 2 组每组 +25 并加 1
        倍率。
      </p>
      <h3>丑角 · 15 张</h3>
      {jokerIds.map((k) => {
        const j = jokers[k]
        return (
          <article key={k}>
            <img loading="lazy" decoding="async" src={art[k]} alt="" />
            <div>
              <b>
                {j.name} · {j.rarity} · {j.price} 铜钱
              </b>
              <br />
              {j.desc}
            </div>
          </article>
        )
      })}
      <h3>擂台 · 6 种规矩</h3>
      {Object.values(bosses).map(([name, desc]) => (
        <p key={name}>
          <b>{name}　</b>
          {desc}
        </p>
      ))}
    </div>
  )
}
