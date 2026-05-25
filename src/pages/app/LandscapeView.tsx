import { useState, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import { startOfDay, endOfDay, format } from '@/lib/date-utils'

const typeColors: Record<string, string> = {
  deepWork: 'rgba(79,110,247,',
  meeting: 'rgba(255,107,138,',
  recovery: 'rgba(54,214,181,',
  social: 'rgba(167,139,250,',
  exercise: 'rgba(255,179,71,',
  other: 'rgba(107,114,128,',
}

export default function LandscapeView() {
  const [selectedDate] = useState(new Date())

  const { data: scheduleList } = trpc.schedule.list.useQuery({
    start: startOfDay(selectedDate).toISOString(),
    end: endOfDay(selectedDate).toISOString(),
  })

  const { data: profile } = trpc.energy.get.useQuery()
  const curve = (profile?.energyCurve as number[] | null) ?? Array(24).fill(5)

  // Generate mountain layers from schedule data
  const mountains = useMemo(() => {
    if (!scheduleList || scheduleList.length === 0) return []

    // Group schedules by time block and type
    const timeBlocks: Record<number, { type: string; intensity: number }[]> = {}
    for (const s of scheduleList) {
      const start = new Date(s.startTime).getHours()
      const end = Math.min(new Date(s.endTime).getHours(), 23)
      for (let h = start; h <= end; h++) {
        if (!timeBlocks[h]) timeBlocks[h] = []
        timeBlocks[h].push({ type: s.type, intensity: s.energyLevel / 10 })
      }
    }

    // Create mountain points for each type
    const layers: { type: string; points: string; color: string; height: number }[] = []
    const types = ['deepWork', 'meeting', 'social', 'recovery', 'exercise', 'other']

    for (let ti = 0; ti < types.length; ti++) {
      const t = types[ti]
      const points: number[] = Array(24).fill(0)
      let hasData = false
      for (let h = 0; h < 24; h++) {
        const blocks = timeBlocks[h] || []
        const match = blocks.filter(b => b.type === t)
        if (match.length > 0) {
          points[h] = match.reduce((a, b) => a + b.intensity, 0) / match.length
          hasData = true
        }
      }
      if (!hasData) continue

      // Convert to polygon points
      const width = 100 / 24
      let poly = `0,100 `
      for (let h = 0; h < 24; h++) {
        const x = h * width
        const y = 100 - points[h] * 60 * (1 - ti * 0.1)
        poly += `${x},${y} ${x + width},${y} `
      }
      poly += `100,100`

      layers.push({
        type: t,
        points: poly,
        color: typeColors[t],
        height: Math.max(...points) * 100,
      })
    }

    return layers.reverse() // Stack from back to front
  }, [scheduleList])

  const totalHours = scheduleList?.reduce((acc, s) =>
    acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0) ?? 0

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>时间景观</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
          {format(selectedDate, 'M月d日 EEEE')} · {totalHours.toFixed(1)}h 日程密度
        </p>
      </div>

      {/* Landscape Canvas */}
      <div className="glass p-4 mb-4 relative overflow-hidden" style={{ height: 320 }}>
        {scheduleList && scheduleList.length > 0 ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            {/* Background gradient */}
            <defs>
              {mountains.map((m, i) => (
                <linearGradient key={i} id={`grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={`${m.color}0.4)`} />
                  <stop offset="100%" stopColor={`${m.color}0.02)`} />
                </linearGradient>
              ))}
            </defs>

            {/* Energy baseline */}
            {curve.map((v, h) => {
              if (h % 3 !== 0) return null
              const x = (h / 24) * 100
              const y = 100 - (v / 10) * 100
              return (
                <g key={h}>
                  <line x1={x} y1={y} x2={x} y2="100" stroke="rgba(79,110,247,0.06)" strokeWidth="0.3" />
                  <text x={x} y="98" fill="rgba(255,255,255,0.2)" fontSize="3" textAnchor="middle">{h}</text>
                </g>
              )
            })}

            {/* Mountain layers */}
            {mountains.map((m, i) => (
              <polygon
                key={i}
                points={m.points}
                fill={`url(#grad-${i})`}
                stroke={`${m.color}0.2)`}
                strokeWidth="0.2"
              />
            ))}

            {/* Schedule events */}
            {scheduleList.map((s) => {
              const startH = new Date(s.startTime).getHours()
              const startM = new Date(s.startTime).getMinutes()
              const x = ((startH + startM / 60) / 24) * 100
              const color = typeColors[s.type]?.replace('rgba(', '').replace(',', '') ?? '107,114,128'
              return (
                <g key={s.id}>
                  <circle cx={x} cy="85" r="1.5" fill={`rgba(${color}0.8)`} />
                  <text x={x} y="82" fill={`rgba(${color}0.9)`} fontSize="2.5" textAnchor="middle">
                    {s.title.length > 6 ? s.title.slice(0, 6) + '..' : s.title}
                  </text>
                </g>
              )
            })}
          </svg>
        ) : (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="text-3xl mb-2">🏔</div>
            <div className="text-sm mb-1">今日景观为空</div>
            <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>添加日程后将显示时间地形</div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-4">
        {Object.entries({ deepWork: '深度工作', meeting: '会议', recovery: '恢复', social: '社交', exercise: '运动', other: '其他' }).map(([type, label]) => (
          <div key={type} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: typeColors[type] + '0.6)' }} />
            <span className="text-[10px]" style={{ color: 'var(--ft-text-sec)' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Schedule cards */}
      {scheduleList && scheduleList.length > 0 && (
        <div className="space-y-2">
          {scheduleList.map((s) => {
            const color = (typeColors[s.type] || 'rgba(107,114,128,') + '0.6)'
            const start = new Date(s.startTime)
            const end = new Date(s.endTime)
            return (
              <div
                key={s.id}
                className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: `${typeColors[s.type]}0.1)` }}
              >
                <div className="w-1 h-8 rounded-full" style={{ background: color }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{s.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
                    {format(start, 'HH:mm')} - {format(end, 'HH:mm')}
                  </div>
                </div>
                <div className="text-[10px] px-2 py-0.5 rounded-md" style={{
                  background: `${typeColors[s.type]}0.2)`,
                  color: typeColors[s.type] + '1)',
                }}>
                  {Math.round((end.getTime() - start.getTime()) / 60000)}m
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
