import { useState, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import { format, startOfDay, endOfDay, startOfWeek, addDays, isSameDay } from '@/lib/date-utils'

const typeColors: Record<string, string> = {
  deepWork: 'rgba(79,110,247,',
  meeting: 'rgba(255,107,138,',
  recovery: 'rgba(54,214,181,',
  social: 'rgba(167,139,250,',
  exercise: 'rgba(255,179,71,',
  other: 'rgba(107,114,128,',
}
const typeLabels: Record<string, string> = {
  deepWork: '深度工作', meeting: '会议', recovery: '恢复',
  social: '社交', exercise: '运动', other: '其他',
}
const typeShort: Record<string, string> = {
  deepWork: '💻', meeting: '📞', recovery: '🫁', social: '☕', exercise: '🏃', other: '📝',
}

/* ─── Date Navigator ─── */
function DateNavigator({ date, onChange }: { date: Date; onChange: (d: Date) => void }) {
  const today = new Date()
  const isToday = isSameDay(date, today)

  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(addDays(date, -1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--ft-glass)' }}>←</button>
        <div className="text-center min-w-[100px]">
          <div className="text-lg font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>{format(date, 'M月d日')}</div>
          <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(date, 'EEEE')}{isToday ? ' · 今天' : ''}</div>
        </div>
        <button onClick={() => onChange(addDays(date, 1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--ft-glass)' }}>→</button>
      </div>
      {!isToday && (
        <button onClick={() => onChange(today)} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: 'rgba(79,110,247,0.15)', color: 'var(--ft-primary-light)' }}>回到今天</button>
      )}
    </div>
  )
}

/* ─── Week overview strip ─── */
function WeekStrip({ selectedDate, onSelect, weekSchedules }: {
  selectedDate: Date; onSelect: (d: Date) => void
  weekSchedules: Array<{ startTime: Date; type: string }>
}) {
  const weekStart = startOfWeek(selectedDate)
  const weekDates = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  )
  // Build density map
  const densityMap = useMemo(() => {
    const map = new Map<string, number>()
    weekDates.forEach(d => map.set(format(d, 'yyyy-MM-dd'), 0))
    weekSchedules.forEach(s => {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd')
      map.set(key, (map.get(key) ?? 0) + 1)
    })
    return map
  }, [weekSchedules, weekDates])

  return (
    <div className="glass p-3 mb-4">
      <div className="flex gap-1">
        {weekDates.map(d => {
          const isSel = isSameDay(d, selectedDate)
          const count = densityMap.get(format(d, 'yyyy-MM-dd')) ?? 0
          const density = Math.min(count / 5, 1) // max at 5 schedules
          return (
            <button
              key={d.toISOString()}
              onClick={() => onSelect(d)}
              className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{
                background: isSel ? 'rgba(79,110,247,0.2)' : 'transparent',
                border: isSel ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent',
              }}
            >
              <span className="text-[9px]" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>
                {['一','二','三','四','五','六','日'][d.getDay() === 0 ? 6 : d.getDay() - 1]}
              </span>
              <span className="text-xs font-bold" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text)' }}>{d.getDate()}</span>
              {/* Density bar */}
              <div className="w-full px-1">
                <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <div className="h-full rounded-full transition-all" style={{
                    width: `${density * 100}%`,
                    background: density > 0.6 ? 'var(--ft-accent)' : density > 0.3 ? 'var(--ft-accent3)' : 'var(--ft-accent2)',
                  }} />
                </div>
              </div>
              {count > 0 && <span className="text-[8px] font-bold" style={{ color: 'var(--ft-text-ter)' }}>{count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function LandscapeView() {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day')

  // Day schedules
  const { data: daySchedules } = trpc.schedule.list.useQuery({
    start: startOfDay(selectedDate).toISOString(),
    end: endOfDay(selectedDate).toISOString(),
  })

  // Week schedules for strip
  const weekStart = startOfWeek(selectedDate)
  const { data: weekSchedulesAll } = trpc.schedule.list.useQuery({
    start: startOfDay(weekStart).toISOString(),
    end: endOfDay(addDays(weekStart, 6)).toISOString(),
  })

  const { data: profile } = trpc.energy.get.useQuery()
  const curve = (profile?.energyCurve as number[] | null) ?? Array(24).fill(5)

  // Mountain layers
  const mountains = useMemo(() => {
    const schedules = viewMode === 'week' ? (weekSchedulesAll ?? []) : (daySchedules ?? [])
    if (schedules.length === 0) return []

    const timeBlocks: Record<number, { type: string; intensity: number }[]> = {}
    for (const s of schedules) {
      const start = new Date(s.startTime).getHours()
      const end = Math.min(new Date(s.endTime).getHours(), 23)
      for (let h = start; h <= end; h++) {
        if (!timeBlocks[h]) timeBlocks[h] = []
        timeBlocks[h].push({ type: s.type, intensity: s.energyLevel / 10 })
      }
    }

    const layers: { type: string; points: string; color: string }[] = []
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
      const width = 100 / 24
      let poly = `0,100 `
      for (let h = 0; h < 24; h++) {
        const x = h * width
        const y = 100 - points[h] * 60 * (1 - ti * 0.1)
        poly += `${x},${y} ${x + width},${y} `
      }
      poly += `100,100`
      layers.push({ type: t, points: poly, color: typeColors[t] })
    }
    return layers.reverse()
  }, [daySchedules, weekSchedulesAll, viewMode])

  const totalHours = (viewMode === 'week' ? weekSchedulesAll : daySchedules)?.reduce((acc, s) =>
    acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0) ?? 0

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      <div className="mb-2">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>时间景观</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
          {viewMode === 'day' ? `${format(selectedDate, 'M月d日')}` : `${format(weekStart, 'M月d日')} - ${format(addDays(weekStart, 6), 'M月d日')}`}
          · {totalHours.toFixed(1)}h 日程密度
        </p>
      </div>

      {/* Date Navigator */}
      <DateNavigator date={selectedDate} onChange={setSelectedDate} />

      {/* Week Strip */}
      <WeekStrip selectedDate={selectedDate} onSelect={setSelectedDate} weekSchedules={weekSchedulesAll ?? []} />

      {/* View mode toggle */}
      <div className="flex gap-2 mb-4">
        <button onClick={() => setViewMode('day')} className="flex-1 py-2 rounded-xl text-xs font-medium transition-all" style={{
          background: viewMode === 'day' ? 'rgba(79,110,247,0.2)' : 'var(--ft-glass)',
          color: viewMode === 'day' ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
          border: viewMode === 'day' ? '1px solid rgba(79,110,247,0.3)' : '1px solid var(--ft-glass-border)',
        }}>日视图</button>
        <button onClick={() => setViewMode('week')} className="flex-1 py-2 rounded-xl text-xs font-medium transition-all" style={{
          background: viewMode === 'week' ? 'rgba(79,110,247,0.2)' : 'var(--ft-glass)',
          color: viewMode === 'week' ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
          border: viewMode === 'week' ? '1px solid rgba(79,110,247,0.3)' : '1px solid var(--ft-glass-border)',
        }}>周视图</button>
      </div>

      {/* Landscape Canvas */}
      <div className="glass p-4 mb-4 relative overflow-hidden" style={{ height: 320 }}>
        {mountains.length > 0 ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              {mountains.map((m, i) => (
                <linearGradient key={i} id={`lg-${i}`} x1="0" y1="0" x2="0" y2="1">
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

            {mountains.map((m, i) => (
              <polygon key={i} points={m.points} fill={`url(#lg-${i})`} stroke={`${m.color}0.2)`} strokeWidth="0.2" />
            ))}

            {/* Schedule events */}
            {(viewMode === 'day' ? daySchedules : weekSchedulesAll)?.map((s) => {
              const startH = new Date(s.startTime).getHours()
              const startM = new Date(s.startTime).getMinutes()
              const x = ((startH + startM / 60) / 24) * 100
              const color = typeColors[s.type]?.replace('rgba(', '').replace(',', '') ?? '107,114,128'
              return (
                <g key={s.id}>
                  <circle cx={x} cy="85" r="1.5" fill={`rgba(${color}0.8)`} />
                  <text x={x} y="82" fill={`rgba(${color}0.9)`} fontSize="2.5" textAnchor="middle">
                    {typeShort[s.type]}{s.title.length > 4 ? s.title.slice(0, 4) + '..' : s.title}
                  </text>
                </g>
              )
            })}
          </svg>
        ) : (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="text-3xl mb-2">🏔</div>
            <div className="text-sm mb-1">{viewMode === 'day' ? format(selectedDate, 'M月d日') : '本周'}景观为空</div>
            <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>添加日程后将显示时间地形</div>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-4">
        {Object.entries(typeLabels).map(([type, label]) => (
          <div key={type} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: typeColors[type] + '0.6)' }} />
            <span className="text-[10px]" style={{ color: 'var(--ft-text-sec)' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Schedule list */}
      {(viewMode === 'day' ? daySchedules : weekSchedulesAll) && (viewMode === 'day' ? daySchedules : weekSchedulesAll)!.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ft-text-sec)' }}>
            {viewMode === 'day' ? format(selectedDate, 'M月d日') : '本周'}日程 ({(viewMode === 'day' ? daySchedules : weekSchedulesAll)!.length})
          </h3>
          {(viewMode === 'day' ? daySchedules : weekSchedulesAll)!.map(s => {
            const color = (typeColors[s.type] || 'rgba(107,114,128,') + '0.6)'
            const start = new Date(s.startTime)
            const end = new Date(s.endTime)
            return (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: `${typeColors[s.type]}0.1)` }}>
                <div className="w-1 h-8 rounded-full" style={{ background: color }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{typeShort[s.type]} {s.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
                    {viewMode === 'week' && <span>{format(start, 'M月d日 ')}</span>}
                    {format(start, 'HH:mm')} - {format(end, 'HH:mm')}
                  </div>
                </div>
                <div className="text-[10px] px-2 py-0.5 rounded-md" style={{ background: `${typeColors[s.type]}0.2)`, color: typeColors[s.type] + '1)' }}>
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
