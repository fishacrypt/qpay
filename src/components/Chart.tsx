
import { useMemo, useState } from 'react'

export interface Point {
  label: string
  value: number
  secondary?: number
  detail?: string
}

export function BarChart({ data, height = 240, unit = '' }: { data: Point[]; height?: number; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 800
  const pad = { l: 8, r: 8, t: 12, b: 26 }

  const { max, ticks } = useMemo(() => {
    const m = Math.max(0, ...data.map((d) => d.value))
    const nice = m === 0 ? 1 : Math.pow(10, Math.floor(Math.log10(m))) * Math.ceil(m / Math.pow(10, Math.floor(Math.log10(m))))
    return { max: nice, ticks: [0, 0.25, 0.5, 0.75, 1].map((t) => t * nice) }
  }, [data])

  const innerW = W - pad.l - pad.r
  const innerH = height - pad.t - pad.b
  const bw = data.length ? innerW / data.length : innerW
  const labelEvery = Math.max(1, Math.ceil(data.length / 8))

  const showTooltip = (index: number) =>
    setHover(Math.max(0, Math.min(data.length - 1, index)))

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full"
        role="group"
        aria-label={`Payment ${unit === 'txns' ? 'transaction count' : 'volume'} chart`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => {
          const y = pad.t + innerH - (t / max) * innerH
          return (
            <line
              key={t}
              x1={pad.l}
              x2={W - pad.r}
              y1={y}
              y2={y}
              stroke="rgba(23,33,31,0.12)"
              strokeDasharray={t === 0 ? undefined : '3 4'}
            />
          )
        })}

        {data.map((d, i) => {
          const h = (d.value / max) * innerH
          const x = pad.l + i * bw

          return (
            <g
              key={`${d.label}-${i}`}
              onMouseEnter={() => setHover(i)}
              onTouchStart={() => setHover(i)}
            >
              <rect
                x={x}
                y={pad.t}
                width={bw}
                height={innerH}
                fill={hover === i ? 'rgba(0,184,156,0.09)' : 'transparent'}
                role="button"
                tabIndex={0}
                aria-label={`${d.detail ?? d.label}: ${d.value.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unit}`}
                onFocus={() => showTooltip(i)}
                onBlur={() => setHover(null)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowRight') {
                    event.preventDefault()
                    showTooltip(i + 1)
                  }
                  if (event.key === 'ArrowLeft') {
                    event.preventDefault()
                    showTooltip(i - 1)
                  }
                }}
              />

              <rect
                x={x + bw * 0.18}
                y={pad.t + innerH - h}
                width={Math.max(1, bw * 0.64)}
                height={h}
                rx={Math.min(3, bw * 0.2)}
                fill={hover === i ? '#008F79' : '#00B89C'}
                opacity={d.value === 0 ? 0 : 0.9}
              />

              {i % labelEvery === 0 && (
                <text
                  x={x + bw / 2}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="IBM Plex Mono"
                  fill="#53615D"
                >
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {hover !== null && data[hover] && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-xl border border-[#DCE5E1] bg-white px-3 py-2 text-xs shadow-[0_10px_30px_rgba(23,33,31,0.12)]"
          style={{
            left: `${Math.min(78, Math.max(2, ((hover + 0.5) / data.length) * 100 - 8))}%`,
          }}
        >
          <div className="font-mono font-medium text-[#53615D]">
            {data[hover].detail ?? data[hover].label}
          </div>

          <div className="num mt-1 text-sm font-semibold text-[#17211F]">
            {data[hover].value.toLocaleString('en-US', { maximumFractionDigits: 2 })} {unit}
          </div>

          {data[hover].secondary !== undefined && (
            <div className="num mt-1 text-[#53615D]">
              {data[hover].secondary} transactions
            </div>
          )}
        </div>
      )}
    </div>
  )
}
