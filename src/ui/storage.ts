import { BACKUP, MAIN, clearSave, loadRunSave, type SaveStorage } from '../engine/save'
import { createRun } from '../engine/run'
export const storage: SaveStorage = {
  get: (k) => localStorage.getItem(k),
  set: (k, v) => localStorage.setItem(k, v),
  remove: (k) => localStorage.removeItem(k),
}
export const unavailable = '当前不会存档'
export const freshRun = () => createRun(crypto.getRandomValues(new Uint32Array(1))[0])
export function boot() {
  const param = new URLSearchParams(location.search).get('seed')
  if (param !== null && /^-?\d+$/.test(param) && Number.isSafeInteger(Number(param))) {
    const url = new URL(location.href)
    url.searchParams.delete('seed')
    try {
      history.replaceState(null, '', url.href)
    } catch {
      /* Some local file viewers do not allow this. */
    }
    return {
      state: createRun(Number(param)),
      intro: true,
      notice: clearSave(storage) ? '' : unavailable,
    }
  }
  let old = false
  const saved = loadRunSave(storage, () => {
    old = true
  })
  if (saved)
    return {
      state: saved.state,
      intro: false,
      notice: saved.from === 'backup' ? '存档损坏，已恢复到上一步' : '',
    }
  let notice = old ? '游戏已更新，旧存档已失效，已开新 run' : ''
  try {
    if (storage.get(MAIN) !== null || storage.get(BACKUP) !== null) {
      notice = '存档无法读取，已开新局'
      clearSave(storage)
    }
  } catch {
    notice = unavailable
  }
  return { state: freshRun(), intro: !old && (!notice || notice === unavailable), notice }
}

export function writable() {
  try {
    storage.set('ddz-probe', '1')
    const ok = storage.get('ddz-probe') === '1'
    storage.remove('ddz-probe')
    return ok
  } catch {
    return false
  }
}
export type Prefs = { speed: 0 | 1 | 2; volume: number; mute: boolean; taught: boolean }
export function readPrefs(): Prefs {
  const fallback: Prefs = {
    speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1,
    volume: 55,
    mute: false,
    taught: false,
  }
  try {
    const p = JSON.parse(storage.get('ddz-ui') || '{}')
    return {
      speed: [0, 1, 2].includes(p.speed) ? p.speed : fallback.speed,
      volume: Number.isFinite(p.volume) ? Math.min(100, Math.max(0, p.volume)) : 55,
      mute: p.mute === true,
      taught: p.taught === true,
    }
  } catch {
    return fallback
  }
}
