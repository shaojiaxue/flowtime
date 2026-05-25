import { useState, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import EditScheduleDialog from '@/components/EditScheduleDialog'
import { format, startOfDay, endOfDay, startOfWeek, startOfMonth, endOfMonth, addDays, addMonths, isSameDay, isSameMonth, getMonthGrid } from '@/lib/date-utils'

// rgba prefix for inline-style concatenation (e.g. + '0.6)')
const typeColors: Record<string, string> = {
  deepWork: 'rgba(79,110,247,', meeting: 'rgba(244,63,94,',
  recovery: 'rgba(16,185,129,', social: 'rgba(139,92,246,',
  exercise: 'rgba(245,158,11,', other: 'rgba(148,163,184,',
}
const typeHex: Record<string, string> = {
  deepWork: '#4F6EF7', meeting: '#F43F5E',
  recovery: '#10B981', social: '#8B5CF6',
  exercise: '#F59E0B', other: '#94A3B8',
}
const typeLight: Record<string, string> = {
  deepWork: '#DBE0FE', meeting: '#FDD8DD',
  recovery: '#D1F7E9', social: '#EDE9FE',
  exercise: '#FEF3C7', other: '#F1F5F9',
}
const typeLabels: Record<string, string> = {
  deepWork: '深度工作', meeting: '会议', recovery: '恢复',
  social: '社交', exercise: '运动', other: '其他',
}
const typeShort: Record<string, string> = {
  deepWork: '💻', meeting: '📞', recovery: '🫁', social: '☕', exercise: '🏃', other: '📝',
}
const WEEK_DAYS = ['一', '二', '三', '四', '五', '六', '日']

/* ─── Day Navigator ─── */
function DayNavigator({ date, onChange }: { date: Date; onChange: (d: Date) => void }) {
  const today = new Date()
  const isToday = isSameDay(date, today)
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(addDays(date, -1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm glass">←</button>
        <div className="text-center min-w-[100px]">
          <div className="text-lg font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>{format(date, 'M月d日')}</div>
          <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(date, 'EEEE')}{isToday ? ' · 今天' : ''}</div>
        </div>
        <button onClick={() => onChange(addDays(date, 1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm glass">→</button>
      </div>
      {!isToday && <button onClick={() => onChange(today)} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: 'rgba(79,110,247,0.08)', color: 'var(--ft-primary-light)' }}>回到今天</button>}
    </div>
  )
}

/* ─── Month Navigator ─── */
function MonthNavigator({ date, onChange }: { date: Date; onChange: (d: Date) => void }) {
  const today = new Date()
  const isCurrentMonth = isSameMonth(date, today)
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(addMonths(date, -1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm glass">←</button>
        <div className="text-center min-w-[100px]">
          <div className="text-lg font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>{format(date, 'yyyy年M月')}</div>
          <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{isCurrentMonth ? '本月' : format(date, 'yyyy')}</div>
        </div>
        <button onClick={() => onChange(addMonths(date, 1))} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm glass">→</button>
      </div>
      {!isCurrentMonth && <button onClick={() => onChange(today)} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: 'rgba(79,110,247,0.08)', color: 'var(--ft-primary-light)' }}>回到本月</button>}
    </div>
  )
}

/* ─── Week Strip ─── */
function WeekStrip({ selectedDate, onSelect, weekSchedules }: {
  selectedDate: Date; onSelect: (d: Date) => void; weekSchedules: Array<{ startTime: Date; type: string }>
}) {
  const weekStart = startOfWeek(selectedDate)
  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const densityMap = useMemo(() => {
    const map = new Map<string, number>()
    weekDates.forEach(d => map.set(format(d, 'yyyy-MM-dd'), 0))
    weekSchedules.forEach(s => { const key = format(new Date(s.startTime), 'yyyy-MM-dd'); map.set(key, (map.get(key) ?? 0) + 1) })
    return map
  }, [weekSchedules, weekDates])

  return (
    <div className="glass p-3 mb-4">
      <div className="flex gap-1">
        {weekDates.map(d => {
          const isSel = isSameDay(d, selectedDate)
          const count = densityMap.get(format(d, 'yyyy-MM-dd')) ?? 0
          const density = Math.min(count / 5, 1)
          return (
            <button key={d.toISOString()} onClick={() => onSelect(d)}
              className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{ background: isSel ? 'rgba(79,110,247,0.1)' : 'transparent', border: isSel ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent' }}>
              <span className="text-[9px]" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>{WEEK_DAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]}</span>
              <span className="text-xs font-bold" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text)' }}>{d.getDate()}</span>
              <div className="w-full px-1"><div className="w-full h-1 rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                <div className="h-full rounded-full" style={{ width: `${density * 100}%`, background: density > 0.6 ? 'var(--ft-accent)' : density > 0.3 ? 'var(--ft-accent3)' : 'var(--ft-accent2)' }} />
              </div></div>
              {count > 0 && <span className="text-[8px] font-bold" style={{ color: 'var(--ft-text-ter)' }}>{count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── SVG Mountain Terrain ─── */
function MountainTerrain({ schedules, curve }: { schedules: Array<{ startTime: Date; endTime: Date; type: string; energyLevel: number; title: string; id: number }>; curve: number[] }) {
  const mountains = useMemo(() => {
    if (schedules.length === 0) return null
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
        if (match.length > 0) { points[h] = match.reduce((a, b) => a + b.intensity, 0) / match.length; hasData = true }
      }
      if (!hasData) continue
      const width = 100 / 24
      let poly = `0,100 `
      for (let h = 0; h < 24; h++) { const x = h * width; const y = 100 - points[h] * 60 * (1 - ti * 0.1); poly += `${x},${y} ${x + width},${y} ` }
      poly += `100,100`
      layers.push({ type: t, points: poly, color: typeColors[t] })
    }
    return layers.reverse()
  }, [schedules])

  if (!mountains) return (
    <div className="flex flex-col items-center justify-center h-full">
      <div className="text-3xl mb-2">🏔</div><div className="text-sm mb-1">景观为空</div><div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>添加日程后将显示时间地形</div>
    </div>
  )

  // Schedule markers with anti-collision layout
  const MIN_GAP = 14 // minimum % gap to avoid overlap
  const markers = (() => {
    const raw = schedules.map((s) => {
      const startH = new Date(s.startTime).getHours()
      const startM = new Date(s.startTime).getMinutes()
      const x = ((startH + startM / 60) / 24) * 100
      return {
        id: s.id,
        x,
        label: `${typeShort[s.type]} ${s.title.length > 5 ? s.title.slice(0, 5) + '..' : s.title}`,
      }
    }).sort((a, b) => a.x - b.x)

    // Stagger vertically when labels are too close
    let lastX = -Infinity
    let stagger = false
    return raw.map((m) => {
      const gap = m.x - lastX
      if (gap < MIN_GAP) {
        stagger = !stagger
      } else {
        stagger = false
      }
      lastX = m.x
      return { ...m, stagger }
    })
  })()

  return (
    <div className="relative w-full h-full" style={{ background: '#FAFBFC' }}>
      {/* SVG terrain */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        {/* Grid: vertical hour lines */}
        {Array.from({ length: 25 }, (_, h) => {
          const x = (h / 24) * 100
          return <line key={`v${h}`} x1={x} y1="0" x2={x} y2="100" stroke={h % 6 === 0 ? '#CBD5E1' : '#E2E8F0'} strokeWidth={h % 6 === 0 ? '0.4' : '0.2'} strokeDasharray={h % 6 === 0 ? 'none' : '1 2'} />
        })}
        {/* Grid: horizontal reference lines */}
        {[25, 50, 75].map((y) => (
          <line key={`h${y}`} x1="0" y1={y} x2="100" y2={y} stroke="#E2E8F0" strokeWidth="0.2" strokeDasharray="2 2" />
        ))}

        {/* Mountain polygons - solid light fills + visible strokes */}
        {mountains.map((m, i) => (
          <polygon
            key={i}
            points={m.points}
            fill={typeLight[m.type] || '#F1F5F9'}
            stroke={typeHex[m.type] || '#94A3B8'}
            strokeWidth="0.6"
            opacity="0.85"
          />
        ))}

        {/* Energy curve overlay line */}
        {(() => {
          const pts = curve.map((v, h) => {
            const x = (h / 24) * 100
            const y = 100 - (v / 10) * 70 // leave some padding
            return `${x},${y}`
          }).join(' ')
          return <polyline points={pts} fill="none" stroke="#4F6EF7" strokeWidth="0.8" strokeDasharray="2 1" opacity="0.5" />
        })()}

        {/* Schedule markers - larger dots */}
        {markers.map((m) => (
          <circle key={m.id} cx={m.x} cy="92" r="2" fill="#1E293B" opacity="0.6" />
        ))}

        {/* X-axis labels in SVG for crisp rendering */}
        {[0, 6, 12, 18, 23].map((h) => (
          <text key={`lbl${h}`} x={(h / 24) * 100} y="98" fill="#94A3B8" fontSize="3.5" textAnchor="middle" fontFamily="Inter, sans-serif">
            {h}:00
          </text>
        ))}
      </svg>

      {/* HTML overlay: readable schedule labels with anti-collision */}
      <div className="absolute inset-0 pointer-events-none">
        {markers.map((m: any) => (
          <div key={m.id} className="absolute flex flex-col items-center" style={{ left: `${m.x}%`, bottom: m.stagger ? '28%' : '12%', transform: 'translateX(-50%)' }}>
            {/* Dot */}
            <div className="w-2 h-2 rounded-full mb-1" style={{ background: '#4F6EF7' }} />
            <span className="text-[9px] font-medium whitespace-nowrap px-2 py-1 rounded-md" style={{ color: '#1E293B', background: 'rgba(255,255,255,0.95)', border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
              {m.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── Month Heatmap Grid ─── */
function MonthHeatmap({ monthDate, schedules }: { monthDate: Date; schedules: Array<{ startTime: Date; endTime: Date }> }) {
  const today = new Date()
  const gridDates = useMemo(() => getMonthGrid(monthDate), [monthDate])

  // Build density + hours map
  const { densityMap, hoursMap } = useMemo(() => {
    const dMap = new Map<string, number>()
    const hMap = new Map<string, number>()
    gridDates.forEach(d => { dMap.set(format(d, 'yyyy-MM-dd'), 0); hMap.set(format(d, 'yyyy-MM-dd'), 0) })
    schedules.forEach(s => {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd')
      dMap.set(key, (dMap.get(key) ?? 0) + 1)
      hMap.set(key, (hMap.get(key) ?? 0) + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000)
    })
    return { densityMap: dMap, hoursMap: hMap }
  }, [schedules, gridDates])

  const maxHours = Math.max(...Array.from(hoursMap.values()), 1)

  return (
    <div className="glass p-3 mb-4">
      <div className="grid grid-cols-7 gap-1 mb-2">
        {WEEK_DAYS.map(d => <div key={d} className="text-center text-[10px] font-medium py-1" style={{ color: 'var(--ft-text-ter)' }}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {gridDates.map((d, i) => {
          const key = format(d, 'yyyy-MM-dd')
          const count = densityMap.get(key) ?? 0
          const hours = hoursMap.get(key) ?? 0
          const isToday = isSameDay(d, today)
          const inMonth = isSameMonth(d, monthDate)
          const heatIntensity = inMonth ? Math.min(hours / maxHours, 1) : 0

          // Heat color: low=blue, mid=purple, high=pink
          const heatColor = heatIntensity > 0.6
            ? `rgba(255,107,138,${0.15 + heatIntensity * 0.35})`
            : heatIntensity > 0.3
              ? `rgba(167,139,250,${0.1 + heatIntensity * 0.3})`
              : heatIntensity > 0
                ? `rgba(79,110,247,${0.1 + heatIntensity * 0.25})`
                : 'transparent'

          return (
            <div key={i} className="relative flex flex-col items-center rounded-xl py-1.5 min-h-[52px] transition-all"
              style={{
                background: heatColor,
                border: isToday ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent',
                opacity: inMonth ? 1 : 0.2,
              }}>
              <span className="text-xs font-bold" style={{ color: isToday ? 'var(--ft-primary)' : inMonth ? 'var(--ft-text)' : 'var(--ft-text-ter)' }}>{d.getDate()}</span>
              {hours > 0 && <span className="text-[8px] mt-0.5" style={{ color: 'var(--ft-text-sec)' }}>{hours.toFixed(1)}h</span>}
              {count > 0 && <div className="flex gap-[2px] mt-0.5">
                {Array.from({ length: Math.min(count, 4) }).map((_, j) => (
                  <div key={j} className="w-1 h-1 rounded-full" style={{ background: heatIntensity > 0.6 ? 'var(--ft-accent)' : heatIntensity > 0.3 ? 'var(--ft-accent4)' : 'var(--ft-primary)' }} />
                ))}
              </div>}
            </div>
          )
        })}
      </div>
      {/* Legend */}
      <div className="flex items-center justify-center gap-3 mt-3">
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ background: 'rgba(79,110,247,0.1)' }} /><span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>轻松</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ background: 'rgba(139,92,246,0.12)' }} /><span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>中等</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded" style={{ background: 'rgba(244,63,94,0.15)' }} /><span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>忙碌</span></div>
      </div>
    </div>
  )
}

export default function LandscapeView() {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [monthCursor, setMonthCursor] = useState(new Date())
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day')
  const [editSchedule, setEditSchedule] = useState<Parameters<typeof EditScheduleDialog>[0]['schedule']>(null)
  const [editOpen, setEditOpen] = useState(false)

  const { data: daySchedules } = trpc.schedule.list.useQuery({
    start: startOfDay(selectedDate).toISOString(),
    end: endOfDay(selectedDate).toISOString(),
  })

  const weekStart = startOfWeek(selectedDate)
  const { data: weekSchedulesAll } = trpc.schedule.list.useQuery({
    start: startOfDay(weekStart).toISOString(),
    end: endOfDay(addDays(weekStart, 6)).toISOString(),
  })

  const { data: profile } = trpc.energy.get.useQuery()
  const curve = profile?.energyCurve
    ? (profile.energyCurve as string).split(",").map(Number)
    : Array(24).fill(5)

  // Month data for heatmap
  const monthStart = startOfMonth(viewMode === 'month' ? monthCursor : selectedDate)
  const { data: monthSchedules } = trpc.schedule.list.useQuery({
    start: monthStart.toISOString(),
    end: endOfMonth(viewMode === 'month' ? monthCursor : selectedDate).toISOString(),
  })

  const totalHours = (viewMode === 'day' ? daySchedules : viewMode === 'week' ? weekSchedulesAll : monthSchedules)?.reduce((acc, s) =>
    acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0) ?? 0

  const activeSchedules = viewMode === 'day' ? daySchedules : viewMode === 'week' ? weekSchedulesAll : monthSchedules

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      <div className="mb-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>时间景观</h1>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#F1F5F9' }}>
            {(['day', 'week', 'month'] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)} className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                style={{ background: viewMode === m ? 'rgba(79,110,247,0.1)' : 'transparent', color: viewMode === m ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>
                {m === 'day' ? '日' : m === 'week' ? '周' : '月'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
          {viewMode === 'day' && format(selectedDate, 'M月d日')}
          {viewMode === 'week' && `${format(weekStart, 'M月d日')} - ${format(addDays(weekStart, 6), 'M月d日')}`}
          {viewMode === 'month' && format(monthCursor, 'yyyy年M月')}
          · {totalHours.toFixed(1)}h 密度
        </p>
      </div>

      {/* Navigator: day nav for day/week, month nav for month */}
      {viewMode === 'month' ? (
        <MonthNavigator date={monthCursor} onChange={setMonthCursor} />
      ) : (
        <DayNavigator date={selectedDate} onChange={setSelectedDate} />
      )}

      {/* Week Strip (day/week only) */}
      {viewMode !== 'month' && <WeekStrip selectedDate={selectedDate} onSelect={setSelectedDate} weekSchedules={weekSchedulesAll ?? []} />}

      {/* ─── DAY / WEEK: SVG Terrain ─── */}
      {viewMode !== 'month' && (
        <div className="glass p-4 mb-4 relative overflow-hidden" style={{ height: 320 }}>
          <MountainTerrain schedules={activeSchedules ?? []} curve={curve} />
        </div>
      )}

      {/* ─── MONTH: Heatmap Grid ─── */}
      {viewMode === 'month' && (
        <MonthHeatmap monthDate={monthCursor} schedules={monthSchedules ?? []} />
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-4">
        {Object.entries(typeLabels).map(([type, label]) => (
          <div key={type} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: typeHex[type] || '#94A3B8' }} />
            <span className="text-[10px]" style={{ color: 'var(--ft-text-sec)' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Schedule list */}
      {activeSchedules && activeSchedules.length > 0 && viewMode !== 'month' && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold mb-2" style={{ color: 'var(--ft-text-sec)' }}>
            {viewMode === 'day' ? format(selectedDate, 'M月d日') : '本周'}日程 ({activeSchedules.length})
          </h3>
          {activeSchedules.map(s => {
            const start = new Date(s.startTime)
            const end = new Date(s.endTime)
            return (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl group cursor-pointer" style={{ background: typeLight[s.type] || '#F1F5F9', border: '1px solid #E2E8F0' }}
                onClick={() => { setEditSchedule(s); setEditOpen(true) }}>
                <div className="w-1 h-8 rounded-full" style={{ background: typeHex[s.type] || '#94A3B8' }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{typeShort[s.type]} {s.title}</div>
                  <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
                    {viewMode === 'week' && <span>{format(start, 'M月d日 ')}</span>}
                    {format(start, 'HH:mm')} - {format(end, 'HH:mm')}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: 'rgba(79,110,247,0.1)', color: 'var(--ft-primary-light)' }}>编辑</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-md" style={{ background: typeLight[s.type] || '#F1F5F9', color: typeHex[s.type] || '#64748B' }}>
                    {Math.round((end.getTime() - start.getTime()) / 60000)}m
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Month summary */}
      {viewMode === 'month' && monthSchedules && (
        <div className="glass p-4">
          <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>{format(monthCursor, 'M月')} 密度统计</h3>
          <div className="grid grid-cols-4 gap-3">
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: 'var(--ft-primary-light)', fontFamily: 'var(--font-display)' }}>{monthSchedules.length}</div>
              <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>总日程</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: 'var(--ft-accent)', fontFamily: 'var(--font-display)' }}>{totalHours.toFixed(0)}h</div>
              <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>总时长</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: 'var(--ft-accent2)', fontFamily: 'var(--font-display)' }}>
                {new Set(monthSchedules.map(s => format(new Date(s.startTime), 'yyyy-MM-dd'))).size}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>活跃天数</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: 'var(--ft-accent3)', fontFamily: 'var(--font-display)' }}>
                {monthSchedules.filter(s => s.type === 'deepWork').length}
              </div>
              <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>深度工作</div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Schedule Dialog */}
      <EditScheduleDialog schedule={editSchedule} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  )
}
