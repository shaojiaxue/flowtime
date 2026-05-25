import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { trpc } from '@/providers/trpc'
import EditScheduleDialog from '@/components/EditScheduleDialog'
import { format, startOfDay, endOfDay, startOfWeek, startOfMonth, endOfMonth, addDays, addMonths, isSameDay, isSameMonth, getMonthGrid } from '@/lib/date-utils'

const typeColors: Record<string, string> = {
  deepWork: '#4F6EF7', meeting: '#FF6B8A', recovery: '#36D6B5',
  social: '#A78BFA', exercise: '#FFB347', other: '#6B7280',
}
const typeLabels: Record<string, string> = {
  deepWork: '深度工作', meeting: '会议', recovery: '恢复',
  social: '社交', exercise: '运动', other: '其他',
}
const typeIcons: Record<string, string> = {
  deepWork: '💻', meeting: '📞', recovery: '🫁', social: '☕', exercise: '🏃', other: '📝',
}
const WEEK_DAYS = ['一', '二', '三', '四', '五', '六', '日']

/* ─── Day Date Navigator ─── */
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
      {!isToday && (
        <button onClick={() => onChange(today)} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: 'rgba(79,110,247,0.15)', color: 'var(--ft-primary-light)' }}>回到今天</button>
      )}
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
      {!isCurrentMonth && (
        <button onClick={() => onChange(today)} className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: 'rgba(79,110,247,0.15)', color: 'var(--ft-primary-light)' }}>回到本月</button>
      )}
    </div>
  )
}

/* ─── Week Strip (below day nav) ─── */
function WeekStrip({ selectedDate, onSelect, scheduleMap, curve }: {
  selectedDate: Date; onSelect: (d: Date) => void
  scheduleMap: Map<string, number>; curve: number[]
}) {
  const weekStart = startOfWeek(selectedDate)
  const weekDates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const today = new Date()
  return (
    <div className="glass p-3 mb-4">
      <div className="flex justify-between items-center mb-2">
        <span className="text-[10px] font-medium" style={{ color: 'var(--ft-text-ter)' }}>{format(weekDates[0], 'M月d日')} - {format(weekDates[6], 'M月d日')}</span>
        <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>点击切换</span>
      </div>
      <div className="flex gap-1">
        {weekDates.map((d) => {
          const key = format(d, 'yyyy-MM-dd')
          const count = scheduleMap.get(key) ?? 0
          const isSel = isSameDay(d, selectedDate)
          const isToday = isSameDay(d, today)
          const energy = curve[(d.getDay() === 0 ? 6 : d.getDay() - 1) * 3 + 1] ?? 5
          return (
            <button key={key} onClick={() => onSelect(d)} className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{ background: isSel ? 'rgba(79,110,247,0.2)' : isToday ? 'rgba(255,255,255,0.04)' : 'transparent', border: isSel ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent' }}>
              <span className="text-[9px]" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>{WEEK_DAYS[d.getDay() === 0 ? 6 : d.getDay() - 1]}</span>
              <span className="text-xs font-bold" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text)' }}>{d.getDate()}</span>
              <div className="w-1 h-1 rounded-full" style={{ background: energy >= 8 ? 'var(--ft-primary)' : energy >= 5 ? 'var(--ft-accent3)' : 'var(--ft-accent)', opacity: count > 0 ? 1 : 0.2 }} />
              {count > 0 && <span className="text-[8px] font-bold" style={{ color: 'var(--ft-primary-light)' }}>{count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Month Grid (full month calendar) ─── */
function MonthGrid({ monthDate, selectedDate, onSelectDate, scheduleMap, totalHoursMap }: {
  monthDate: Date; selectedDate: Date; onSelectDate: (d: Date) => void
  scheduleMap: Map<string, number>; totalHoursMap: Map<string, number>
}) {
  const today = new Date()
  const gridDates = useMemo(() => getMonthGrid(monthDate), [monthDate])
  const isCurrentMonth = (d: Date) => isSameMonth(d, monthDate)

  return (
    <div className="glass p-3 mb-4">
      {/* Week day headers */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {WEEK_DAYS.map(d => (
          <div key={d} className="text-center text-[10px] font-medium py-1" style={{ color: 'var(--ft-text-ter)' }}>{d}</div>
        ))}
      </div>
      {/* Day grid */}
      <div className="grid grid-cols-7 gap-1">
        {gridDates.map((d, i) => {
          const key = format(d, 'yyyy-MM-dd')
          const count = scheduleMap.get(key) ?? 0
          const hours = totalHoursMap.get(key) ?? 0
          const isSel = isSameDay(d, selectedDate)
          const isToday = isSameDay(d, today)
          const inMonth = isCurrentMonth(d)
          const density = Math.min(count / 4, 1) // cap at 4

          return (
            <button key={i} onClick={() => inMonth && onSelectDate(d)}
              className="relative flex flex-col items-center rounded-xl transition-all py-1.5 min-h-[52px]"
              style={{
                background: isSel ? 'rgba(79,110,247,0.25)' : isToday ? 'rgba(79,110,247,0.08)' : 'transparent',
                border: isSel ? '1px solid rgba(79,110,247,0.4)' : isToday ? '1px solid rgba(79,110,247,0.15)' : '1px solid transparent',
                opacity: inMonth ? 1 : 0.25,
                cursor: inMonth ? 'pointer' : 'default',
              }}>
              {/* Date number */}
              <span className="text-xs font-bold" style={{ color: isSel ? 'var(--ft-primary-light)' : isToday ? 'var(--ft-primary)' : inMonth ? 'var(--ft-text)' : 'var(--ft-text-ter)' }}>
                {d.getDate()}
              </span>
              {/* Density bar */}
              {count > 0 && (
                <div className="w-full px-1 mt-0.5">
                  <div className="w-full h-[3px] rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                    <div className="h-full rounded-full transition-all" style={{
                      width: `${density * 100}%`,
                      background: hours > 6 ? 'var(--ft-accent)' : hours > 3 ? 'var(--ft-accent3)' : 'var(--ft-accent2)',
                    }} />
                  </div>
                </div>
              )}
              {/* Schedule count */}
              {count > 0 && (
                <span className="text-[8px] mt-0.5 font-medium" style={{ color: 'var(--ft-text-ter)' }}>{count}项</span>
              )}
              {/* Today dot */}
              {isToday && !isSel && <div className="absolute bottom-1 w-1 h-1 rounded-full" style={{ background: 'var(--ft-primary)' }} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Day Energy Bar ─── */
function DayEnergyBar({ curve, date }: { curve: number[]; date: Date }) {
  const hourLabels = [6, 9, 12, 15, 18, 21]
  const maxVal = Math.max(...curve, 1)
  return (
    <div className="glass p-4 mb-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs font-medium" style={{ color: 'var(--ft-text-sec)' }}>{format(date, 'M月d日')} 能量曲线</span>
        <div className="flex gap-3 text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: 'var(--ft-primary)' }} />高峰</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: 'var(--ft-accent3)' }} />平稳</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: 'var(--ft-accent)' }} />低谷</span>
        </div>
      </div>
      {/* Chart container with explicit min-height */}
      <div className="flex gap-[3px] items-end" style={{ height: 80, minHeight: 80 }}>
        {curve.map((v, i) => {
          const h = Math.round((i * 24) / curve.length)
          const isDaytime = h >= 6 && h <= 22
          const pct = Math.max(8, (v / maxVal) * 90)
          const barColor = v >= 8 ? 'var(--ft-primary)' : v >= 5 ? 'var(--ft-accent3)' : 'var(--ft-accent)'
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative" style={{ height: '100%', justifyContent: 'flex-end' }}>
              <div
                className="w-full rounded-t"
                style={{
                  height: `${pct}%`,
                  minHeight: 4,
                  background: isDaytime
                    ? `linear-gradient(180deg, ${barColor}66 0%, ${barColor}33 100%)`
                    : `linear-gradient(180deg, ${barColor}33 0%, ${barColor}11 100%)`,
                  borderTop: `2px solid ${barColor}`,
                  transition: 'height 0.3s ease',
                }}
              />
              {/* Tooltip on hover */}
              <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] px-2 py-0.5 rounded-md whitespace-nowrap z-10"
                style={{ background: 'var(--ft-glass)', color: 'var(--ft-text-sec)', border: '1px solid var(--ft-glass-border)' }}>
                {h}:00 · {v}/10
              </div>
            </div>
          )
        })}
      </div>
      {/* X-axis labels */}
      <div className="flex justify-between mt-2 pt-1" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
        {hourLabels.map(h => (
          <span key={h} className="text-[10px] tabular-nums" style={{ color: 'var(--ft-text-ter)' }}>{h}:00</span>
        ))}
      </div>
    </div>
  )
}

/* ─── Schedule Item ─── */
function ScheduleItem({ schedule, onEdit }: { schedule: { id: number; title: string; startTime: Date; endTime: Date; type: string; hasBreathGap: boolean; location: string | null; energyLevel: number; status: string }; onEdit: (s: typeof schedule) => void }) {
  const color = typeColors[schedule.type] || '#6B7280'
  const utils = trpc.useUtils()
  const deleteMutation = trpc.schedule.delete.useMutation({ onSuccess: () => utils.schedule.list.invalidate() })
  const updateMutation = trpc.schedule.update.useMutation({ onSuccess: () => utils.schedule.list.invalidate() })
  const start = new Date(schedule.startTime)
  const end = new Date(schedule.endTime)
  const duration = (end.getTime() - start.getTime()) / 60000
  const isCompleted = schedule.status === 'completed'

  return (
    <div className="flex gap-3 items-start group">
      <div className="text-right min-w-[50px] pt-1">
        <div className="text-xs font-medium" style={isCompleted ? { color: 'var(--ft-text-ter)', textDecoration: 'line-through' } : undefined}>{format(start, 'HH:mm')}</div>
        <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(end, 'HH:mm')}</div>
      </div>
      <div className="flex flex-col items-center pt-1">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: isCompleted ? 'var(--ft-text-ter)' : color }} />
        <div className="w-px flex-1 min-h-[20px]" style={{ background: 'rgba(255,255,255,0.06)' }} />
      </div>
      <div className="flex-1 pb-3">
        <div className="p-3 rounded-xl transition-all duration-200 hover:translate-x-0.5 relative overflow-hidden"
          style={{ background: isCompleted ? 'rgba(255,255,255,0.02)' : `${color}15`, borderLeft: `3px solid ${isCompleted ? 'var(--ft-text-ter)' : color}` }}>
          {isCompleted && <div className="absolute inset-0 opacity-30" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.02))' }} />}
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold" style={isCompleted ? { color: 'var(--ft-text-ter)', textDecoration: 'line-through' } : undefined}>{typeIcons[schedule.type]} {schedule.title}</span>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => onEdit(schedule)} className="text-xs px-2 py-0.5 rounded-md" style={{ background: 'rgba(79,110,247,0.2)', color: 'var(--ft-primary-light)' }}>编辑</button>
              {!isCompleted && <button onClick={() => updateMutation.mutate({ id: schedule.id, status: 'completed' })} className="text-xs px-2 py-0.5 rounded-md" style={{ background: 'rgba(54,214,181,0.2)', color: 'var(--ft-accent2)' }}>✓</button>}
              <button onClick={() => deleteMutation.mutate({ id: schedule.id })} className="text-xs px-2 py-0.5 rounded-md" style={{ background: 'rgba(255,107,138,0.2)', color: 'var(--ft-accent)' }}>✕</button>
            </div>
          </div>
          {schedule.location && <div className="text-[10px] mb-1" style={{ color: 'var(--ft-text-ter)' }}>📍 {schedule.location}</div>}
          <div className="flex items-center gap-2">
            <span className="text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: `${color}20`, color }}>{typeLabels[schedule.type]}</span>
            <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{duration >= 60 ? `${Math.floor(duration / 60)}h${duration % 60}m` : `${duration}m`}</span>
            <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>⚡ {schedule.energyLevel}/10</span>
          </div>
        </div>
        {schedule.hasBreathGap && (
          <div className="breath-gap mt-2 mx-4 px-3 py-1.5 flex items-center gap-1.5">
            <span className="text-xs">🫁</span>
            <span className="text-[10px]" style={{ color: 'var(--ft-accent2)' }}>呼吸间隙 · 建议深呼吸 2min</span>
          </div>
        )}
      </div>
    </div>
  )
}

/* ─── Main Calendar View ─── */
export default function CalendarView() {
  const navigate = useNavigate()
  const [viewMode, setViewMode] = useState<'day' | 'month'>('day')
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [monthCursor, setMonthCursor] = useState(new Date()) // for month view
  const [editSchedule, setEditSchedule] = useState<Parameters<typeof EditScheduleDialog>[0]['schedule']>(null)
  const [editOpen, setEditOpen] = useState(false)

  // Energy profile
  const { data: profile } = trpc.energy.get.useQuery()
  const curve = profile?.energyCurve
    ? (profile.energyCurve as string).split(",").map(Number)
    : [3, 3, 3, 4, 5, 6, 7, 8, 9, 9, 8, 7, 6, 6, 7, 8, 7, 6, 5, 4, 4, 3, 3, 3]

  // Fetch selected week for strip
  const weekStart = startOfWeek(selectedDate)
  const { data: weekSchedules } = trpc.schedule.list.useQuery({
    start: startOfDay(weekStart).toISOString(),
    end: endOfDay(addDays(weekStart, 6)).toISOString(),
  })

  // Fetch selected day
  const { data: daySchedules, isLoading } = trpc.schedule.list.useQuery({
    start: startOfDay(selectedDate).toISOString(),
    end: endOfDay(selectedDate).toISOString(),
  })

  // Fetch full month for grid
  const monthStart = startOfMonth(monthCursor)
  const monthEnd = endOfMonth(monthCursor)
  const { data: monthSchedules } = trpc.schedule.list.useQuery({
    start: monthStart.toISOString(),
    end: monthEnd.toISOString(),
  })

  // Build count map for week strip
  const scheduleMap = useMemo(() => {
    const map = new Map<string, number>()
    weekSchedules?.forEach(s => { map.set(format(new Date(s.startTime), 'yyyy-MM-dd'), (map.get(format(new Date(s.startTime), 'yyyy-MM-dd')) ?? 0) + 1) })
    return map
  }, [weekSchedules])

  // Build count + hours map for month grid
  const { monthCountMap, monthHoursMap } = useMemo(() => {
    const countMap = new Map<string, number>()
    const hoursMap = new Map<string, number>()
    monthSchedules?.forEach(s => {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd')
      countMap.set(key, (countMap.get(key) ?? 0) + 1)
      const h = (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000
      hoursMap.set(key, (hoursMap.get(key) ?? 0) + h)
    })
    return { monthCountMap: countMap, monthHoursMap: hoursMap }
  }, [monthSchedules])

  // Handle selecting a date from month grid → switch to day view
  const handleSelectFromGrid = (d: Date) => {
    setSelectedDate(d)
    setMonthCursor(d)
    setViewMode('day')
  }

  const scheduleCount = daySchedules?.length ?? 0
  const meetingCount = daySchedules?.filter(s => s.type === 'meeting').length ?? 0

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Title + View Toggle */}
      <div className="mb-2">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>能量日历</h1>
          <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <button onClick={() => setViewMode('day')} className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{ background: viewMode === 'day' ? 'rgba(79,110,247,0.2)' : 'transparent', color: viewMode === 'day' ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>日</button>
            <button onClick={() => setViewMode('month')} className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{ background: viewMode === 'month' ? 'rgba(79,110,247,0.2)' : 'transparent', color: viewMode === 'month' ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>月</button>
          </div>
        </div>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
          {viewMode === 'day' ? '选择日期查看能量分布和日程' : '点击日期切换到日视图'}
        </p>
      </div>

      {/* ─── DAY VIEW ─── */}
      {viewMode === 'day' && (
        <>
          <DayNavigator date={selectedDate} onChange={setSelectedDate} />
          <WeekStrip selectedDate={selectedDate} onSelect={setSelectedDate} scheduleMap={scheduleMap} curve={curve} />

          {meetingCount >= 2 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: 'rgba(54,214,181,0.08)', border: '1px solid rgba(54,214,181,0.15)' }}>
              <span className="text-sm" style={{ animation: 'breathe 3s ease-in-out infinite' }}>◎</span>
              <span className="text-xs" style={{ color: 'var(--ft-accent2)' }}>今日有 {meetingCount} 个会议，已插入 {meetingCount - 1} 段呼吸间隙</span>
            </div>
          )}

          <DayEnergyBar curve={curve} date={selectedDate} />

          <div className="glass p-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: 'rgba(79,110,247,0.15)' }}>⚡</div>
              <div className="flex-1">
                <div className="text-sm font-semibold">能量峰值 {curve.indexOf(Math.max(...curve))}:00 · 低谷 {curve.indexOf(Math.min(...curve))}:00</div>
                <div className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>
                  {scheduleCount === 0 ? `${format(selectedDate, 'M月d日')} 暂无日程` : `${scheduleCount} 个日程已安排`}
                </div>
              </div>
            </div>
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ft-text-sec)' }}>{format(selectedDate, 'M月d日')} 日程</h2>
              <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
                {daySchedules?.reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0).toFixed(1) ?? 0}h
              </span>
            </div>

            {isLoading ? (
              <div className="text-center py-8"><div className="text-sm" style={{ color: 'var(--ft-text-ter)' }}>加载中...</div></div>
            ) : daySchedules && daySchedules.length > 0 ? (
              <div>{daySchedules.map(s => <ScheduleItem key={s.id} schedule={s} onEdit={(sched) => { setEditSchedule(sched); setEditOpen(true) }} />)}</div>
            ) : (
              <div className="text-center py-12 glass">
                <div className="text-2xl mb-2">🌊</div>
                <div className="text-sm mb-1">{format(selectedDate, 'M月d日')} 暂无日程</div>
                <div className="text-xs mb-3" style={{ color: 'var(--ft-text-ter)' }}>用自然语言创建你的第一个日程</div>
                <button onClick={() => navigate('/app/ai')} className="px-4 py-2 rounded-full text-xs font-medium text-white" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>让 AI 帮你安排</button>
              </div>
            )}
          </div>
        </>
      )}

      {/* ─── MONTH VIEW ─── */}
      {viewMode === 'month' && (
        <>
          <MonthNavigator date={monthCursor} onChange={setMonthCursor} />
          <MonthGrid
            monthDate={monthCursor}
            selectedDate={selectedDate}
            onSelectDate={handleSelectFromGrid}
            scheduleMap={monthCountMap}
            totalHoursMap={monthHoursMap}
          />
          {/* Month summary */}
          <div className="glass p-4 mb-4">
            <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>{format(monthCursor, 'M月')} 概览</h3>
            <div className="grid grid-cols-4 gap-3">
              <div className="text-center">
                <div className="text-lg font-bold" style={{ color: 'var(--ft-primary-light)', fontFamily: 'var(--font-display)' }}>{monthSchedules?.length ?? 0}</div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>总日程</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-bold" style={{ color: 'var(--ft-accent2)', fontFamily: 'var(--font-display)' }}>
                  {monthSchedules?.reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0).toFixed(0) ?? 0}h
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>总时长</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-bold" style={{ color: 'var(--ft-accent)', fontFamily: 'var(--font-display)' }}>
                  {monthSchedules?.filter(s => s.type === 'meeting').length ?? 0}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>会议</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-bold" style={{ color: 'var(--ft-accent4)', fontFamily: 'var(--font-display)' }}>
                  {Array.from(monthCountMap.values()).filter(c => c > 0).length}
                </div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>活跃天数</div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Edit Schedule Dialog */}
      <EditScheduleDialog
        schedule={editSchedule}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  )
}
