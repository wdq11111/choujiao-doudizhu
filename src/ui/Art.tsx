import React from 'react'
export function Icon({
  kind,
}: {
  kind: 'log' | 'restart' | 'swap' | 'start' | 'close' | 'cards' | 'crown' | 'tick'
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          {
            log: 'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5',
            restart: 'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
            swap: 'M3 8h17l-4-4 M21 16H4l4 4',
            start: 'M4 12h16m-6-6 6 6-6 6',
            close: 'M5 5l14 14M19 5 5 19',
            cards: 'M10 5h10v16H10zM6 18 3 4l10-2 .5 3',
            crown: 'M3 6l5 5 4-8 4 8 5-5-2 12H5zM6 21h12',
            tick: 'M5 12l4 4L19 6',
          }[kind]
        }
      />
    </svg>
  )
}
export function Mask({ side }: { side: 'red' | 'blue' | 'gold' }) {
  const colour = { red: '#bc4031', blue: '#2e7480', gold: '#c18135' }[side]
  return (
    <svg className="mask" aria-hidden="true" viewBox="0 0 100 108">
      <path
        fill="#102123"
        stroke="#e6bd72"
        strokeWidth="2"
        d="M50 3Q8 3 8 42L14 70Q26 100 50 105Q74 100 86 70L92 42Q92 3 50 3"
      />
      <path fill={colour} d="M50 7 Q7 7 13 49L20 72Q33 97 50 101Q67 97 80 72L87 49Q93 7 50 7" />
      {[1, -1].map((d) => (
        <g key={d} transform={d === 1 ? '' : 'translate(100 0) scale(-1 1)'}>
          <path fill="#f7e8c9" d="M46 76C23 79 22 55 16 35Q28 38 31 23Q46 29 42 46Q40 52 49 61Z" />
          <path
            fill="#102123"
            d="M49 60C42 43 16 50 22 27Q28 38 33 30Q37 39 30 38Q45 46 49 60M18 46Q38 42 46 63Q25 66 18 46"
          />
          <path fill="#f8dfaa" d="M25 52Q33 50 41 59Q31 61 25 52" />
          <circle cx="34" cy="56" r="3.4" fill="#0b191a" />
          <path fill="#122226" d="M17 55Q26 74 41 67Q39 82 26 72Q28 89 43 89L48 99Q25 92 17 55" />
          <path fill="#f6e2b4" d="M49 71Q38 75 33 83Q40 79 49 81" />
          <path
            stroke="#ebbd67"
            strokeWidth="2"
            fill="none"
            d={side === 'red' ? 'M19 28Q33 9 38 25L48 42' : 'M15 33Q31 11 37 20Q39 28 31 23L43 37'}
          />
        </g>
      ))}
      <path
        fill="#182327"
        d="M50 7L61 20 50 48 39 20Z M50 55L57 71 50 68 43 71Z M32 83Q50 75 68 83L50 92Z"
      />
      <path fill="#f4e5c1" d="M50 12L55 20 50 32 45 20Z M41 83L50 81 59 83 50 85Z" />
      <circle cx="50" cy="20" r="3" fill={colour} />
    </svg>
  )
}
