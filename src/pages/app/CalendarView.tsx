import { useState, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import { format, subDays, addDays, subMonths, addMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, isSameMonth, isSameDay, getWeek } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import EditScheduleDialog from '@/components/EditScheduleDialog'
import {
  ChevronLeft, ChevronRight, Calendar as CalIcon, Zap, TrendingDown,
  CheckCircle2, Dumbbell, Users, Coffee,
  Briefcase, Moon, Sunrise,
} from 'lucide-react'

const TYPE_META: Record<string, { label: string; icon: any; color: string; bg: string }> = {
  deepWork: { label: '深度工作', icon: Zap, color: '#5468FF', bg: '#E8EAFF' },
  meeting: { label: '会议', icon: Users, color: '#F43F5E', bg: '#FEF0F2' },
  recovery: { label: '休息', icon: Moon, color: '#10B981', bg: '#E6F9F0' },
  social: { label: '社交', icon: Coffee, color: '#8B5CF6', bg: '#F3F0FE' },
  exercise: { label: '运动', icon: Dumbbell, color: '#F59E0B', bg: '#FEF7E8' },
  other: { label: '其他', icon: Briefcase, color: '#6B7280', bg: '#F3F4F6' },
}

/* ─── Day Energy Bar ─── */
function DayEnergyBar({ curve, date }: { curve: number[]; date: Date }) {
  const labels = [6, 9, 12, 15, 18, 21]
  const maxVal = Math.max(...curve, 1)
  return (
    <div className="glass p-4 mb-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs font-semibold" style={{ color: 'var(--ft-text-sec)' }}>
          {format(date, 'M月d日 EEEE', { locale: zhCN })} 能量曲线
        </span>
        <div className="flex gap-2">
          {[
            { l: '高峰', c: '#5468FF' }, { l: '平稳', c: '#F59E0B' }, { l: '低谷', c: '#F43F5E' },
          ].map((t) => (
            <span key={t.l} className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: t.c }} />{t.l}
            </span>
          ))}
        </div>
      </div>
      <div className="flex gap-[2px] items-end" style={{ height: 64 }}>
        {curve.map((v, i) => {
          const h = Math.round((i * 24) / curve.length)
          const pct = Math.max(6, (v / maxVal) * 88)
          const barColor = v >= 8 ? '#5468FF' : v >= 5 ? '#F59E0B' : '#F43F5E'
          return (
            <div key={i} className="flex-1 flex flex-col items-center justify-end group relative" style={{ height: '100%' }}>
              <div className="absolute -top-6 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] px-1.5 py-0.5 rounded-md whitespace-nowrap z-10 font-medium"
                style={{ background: '#1A1D2B', color: '#fff' }}>
                {h}:00 · {v}/10
              </div>
              <div className="w-full rounded-t-sm" style={{ height: `${pct}%`, minHeight: 3, background: `linear-gradient(180deg, ${barColor}40 0%, ${barColor}18 100%)`, borderTop: `2px solid ${barColor}` }} />
            </div>
          )
        })}
      </div>
      <div className="flex justify-between mt-2 pt-1" style={{ borderTop: '1px solid var(--ft-border)' }}>
        {labels.map((h) => <span key={h} className="text-[10px] tabular-nums" style={{ color: 'var(--ft-text-ter)' }}>{h}:00</span>)}
      </div>
    </div>
  )
}

/* ─── Schedule Item ─── */
function ScheduleItem({ schedule, onEdit }: { schedule: any; onEdit: (s: any) => void }) {
  const meta = TYPE_META[schedule.type] || TYPE_META.other
  const Icon = meta.icon
  const start = new Date(schedule.startTime)
  const end = new Date(schedule.endTime)
  const mins = Math.round((end.getTime() - start.getTime()) / 60000)
  const isDone = schedule.status === 'completed'

  return (
    <div className="group flex items-start gap-3 p-3 rounded-xl transition-all hover:shadow-sm cursor-pointer"
      style={{ background: meta.bg, border: '1px solid var(--ft-border)' }}
      onClick={() => onEdit(schedule)}>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: meta.color + '15' }}>
        <Icon className="w-4 h-4" style={{ color: meta.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`text-sm font-semibold truncate ${isDone ? 'line-through opacity-50' : ''}`}>{schedule.title}</span>
          {isDone && <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#10B981' }} />}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md" style={{ background: meta.color + '12', color: meta.color }}>{meta.label}</span>
          <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(start, 'HH:mm')}-{format(end, 'HH:mm')} · {mins}分钟</span>
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-[10px] px-2 py-1 rounded-md font-medium" style={{ background: '#5468FF12', color: '#5468FF' }}>编辑</span>
      </div>
    </div>
  )
}

/* ─── Week View ─── */
function WeekView({ selectedDate, schedules, onSelectDay }: { selectedDate: Date; schedules: any[]; onSelectDay: (d: Date) => void }) {
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 })
  const weekNumber = getWeek(selectedDate, { weekStartsOn: 1 })

  const days = useMemo(() => {
    const d: Date[] = []
    for (let i = 0; i < 7; i++) d.push(addDays(weekStart, i))
    return d
  }, [weekStart])

  const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold" style={{ color: 'var(--ft-text-sec)' }}>
          第{weekNumber}周 · {format(weekStart, 'M月d日')} - {format(weekEnd, 'M月d日')}
        </span>
      </div>

      {days.map((day, idx) => {
        const isToday = isSameDay(day, new Date())
        const isSelected = isSameDay(day, selectedDate)
        const dayScheds = schedules.filter((s: any) => isSameDay(new Date(s.startTime), day))
        const totalMin = dayScheds.reduce((a: number, s: any) => a + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000, 0)

        return (
          <div key={day.toISOString()}
            className="rounded-xl transition-all hover:shadow-sm cursor-pointer"
            style={{
              background: isSelected ? '#E8EAFF' : '#fff',
              border: `1.5px solid ${isSelected ? '#5468FF30' : 'var(--ft-border)'}`,
            }}
            onClick={() => onSelectDay(day)}>
            <div className="flex items-center gap-3 px-3 py-2.5">
              <div className="flex flex-col items-center w-9">
                <span className="text-[10px] font-medium" style={{ color: isToday ? '#5468FF' : 'var(--ft-text-ter)' }}>{dayNames[idx]}</span>
                <span className="text-sm font-bold" style={{ color: isToday ? '#5468FF' : 'var(--ft-text)' }}>{day.getDate()}</span>
                {isToday && <span className="w-1 h-1 rounded-full mt-0.5" style={{ background: '#5468FF' }} />}
              </div>
              <div className="flex-1 min-w-0">
                {dayScheds.length === 0 ? (
                  <span className="text-[11px]" style={{ color: 'var(--ft-text-ter)' }}>无日程</span>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {dayScheds.slice(0, 4).map((s: any) => {
                      const cfg = TYPE_META[s.type] || TYPE_META.other
                      return (
                        <span key={s.id} className="text-[10px] px-1.5 py-0.5 rounded-md font-medium" style={{ background: cfg.bg, color: cfg.color }}>
                          {format(new Date(s.startTime), 'HH:mm')} {s.title.slice(0, 6)}
                        </span>
                      )
                    })}
                    {dayScheds.length > 4 && <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>+{dayScheds.length - 4}</span>}
                  </div>
                )}
              </div>
              {totalMin > 0 && <span className="text-[10px] tabular-nums" style={{ color: 'var(--ft-text-ter)' }}>{Math.round(totalMin)}m</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ─── Month Grid ─── */
function MonthGrid({ monthDate, schedules, onSelect }: { monthDate: Date; schedules: any[]; onSelect: (d: Date) => void }) {
  const grid = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthDate), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 })
    const days: Date[] = []
    let d = start
    while (d <= end) { days.push(d); d = addDays(d, 1) }
    return days
  }, [monthDate])

  const densityMap = useMemo(() => {
    const m = new Map<string, number>()
    grid.forEach((d) => m.set(format(d, 'yyyy-MM-dd'), 0))
    schedules.forEach((s) => {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd')
      if (m.has(key)) m.set(key, (m.get(key) || 0) + 1)
    })
    return m
  }, [grid, schedules])

  return (
    <div className="glass p-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-sm font-semibold" style={{ fontFamily: 'var(--font-display)' }}>{format(monthDate, 'yyyy年M月', { locale: zhCN })}</span>
        <div className="flex items-center gap-1">
          {['一', '二', '三', '四', '五', '六', '日'].map((d) => (
            <span key={d} className="w-8 text-center text-[10px] font-medium" style={{ color: 'var(--ft-text-ter)' }}>{d}</span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grid.map((d) => {
          const count = densityMap.get(format(d, 'yyyy-MM-dd')) || 0
          const isToday = isSameDay(d, new Date())
          const inMonth = isSameMonth(d, monthDate)
          return (
            <button key={d.toISOString()} onClick={() => onSelect(d)}
              className="h-9 rounded-lg flex flex-col items-center justify-center relative transition-all hover:shadow-sm"
              style={{ opacity: inMonth ? 1 : 0.3, background: isToday ? 'var(--ft-primary)' : count > 0 ? '#E8EAFF' : 'transparent' }}>
              <span className="text-xs font-medium" style={{ color: isToday ? '#fff' : 'var(--ft-text)' }}>{d.getDate()}</span>
              {count > 0 && !isToday && <span className="absolute bottom-0.5 w-1 h-1 rounded-full" style={{ background: '#5468FF' }} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Main ─── */
export default function CalendarView() {
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day')
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [monthCursor, setMonthCursor] = useState(new Date())
  const [editSchedule, setEditSchedule] = useState<any>(null)
  const [editOpen, setEditOpen] = useState(false)
  // Query range based on view mode
  const queryStart = useMemo(() => {
    if (viewMode === 'week') { const s = startOfWeek(selectedDate, { weekStartsOn: 1 }); s.setHours(0, 0, 0, 0); return s }
    const s = new Date(selectedDate); s.setHours(0, 0, 0, 0); return s
  }, [selectedDate, viewMode])
  const queryEnd = useMemo(() => {
    if (viewMode === 'week') { const e = endOfWeek(selectedDate, { weekStartsOn: 1 }); e.setHours(23, 59, 59, 999); return e }
    const e = new Date(selectedDate); e.setHours(23, 59, 59, 999); return e
  }, [selectedDate, viewMode])
  const { data: rangeData } = trpc.schedule.list.useQuery({ start: queryStart.toISOString(), end: queryEnd.toISOString() })
  const { data: profile } = trpc.energy.get.useQuery()

  const curve = useMemo(() => profile?.energyCurve ? (profile.energyCurve as string).split(',').map(Number) : Array(24).fill(5), [profile])
  const activeSchedules = useMemo(() => (rangeData ?? []).filter((s: any) => ['scheduled', 'completed'].includes(s.status)), [rangeData])
  const daySchedules = useMemo(() => {
    const ds = format(selectedDate, 'yyyy-MM-dd')
    return activeSchedules.filter((s: any) => format(new Date(s.startTime), 'yyyy-MM-dd') === ds)
  }, [activeSchedules, selectedDate])
  const totalMins = daySchedules.reduce((a: number, s: any) => a + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000, 0)
  const peakH = curve.indexOf(Math.max(...curve))
  const lowH = curve.indexOf(Math.min(...curve))

  return (
    <div style={{ animation: 'fadeInUp 0.3s ease' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>能量日历</h1>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--ft-text-ter)' }}>{format(selectedDate, 'yyyy年M月d日 EEEE', { locale: zhCN })}</p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => {
            if (viewMode === 'day') { setSelectedDate(subDays(selectedDate, 1)) }
            else if (viewMode === 'week') { setSelectedDate(subDays(selectedDate, 7)) }
            else { setMonthCursor(subMonths(monthCursor, 1)) }
          }} className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text-sec)' }}><ChevronLeft className="w-4 h-4" /></button>
          <button onClick={() => { setSelectedDate(new Date()); setMonthCursor(new Date()) }} className="px-2.5 h-7 rounded-lg text-[11px] font-medium transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text)' }}>今天</button>
          <button onClick={() => {
            if (viewMode === 'day') { setSelectedDate(addDays(selectedDate, 1)) }
            else if (viewMode === 'week') { setSelectedDate(addDays(selectedDate, 7)) }
            else { setMonthCursor(addMonths(monthCursor, 1)) }
          }} className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text-sec)' }}><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="flex gap-1 p-0.5 rounded-xl mb-4" style={{ background: '#F0F1F5', width: 'fit-content' }}>
        {[{ k: 'day' as const, l: '日' }, { k: 'week' as const, l: '周' }, { k: 'month' as const, l: '月' }].map((v) => (
          <button key={v.k} onClick={() => setViewMode(v.k)}
            className="px-3 py-1 rounded-lg text-[11px] font-semibold transition-all"
            style={{ background: viewMode === v.k ? '#fff' : 'transparent', color: viewMode === v.k ? 'var(--ft-text)' : 'var(--ft-text-ter)', boxShadow: viewMode === v.k ? '0 1px 2px rgba(0,0,0,0.06)' : 'none' }}>
            {v.l}
          </button>
        ))}
      </div>

      {viewMode === 'day' ? (
        <>
          <DayEnergyBar curve={curve} date={selectedDate} />

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { icon: CalIcon, label: '日程', value: `${daySchedules.length}项`, color: '#5468FF' },
              { icon: Zap, label: '峰值', value: `${peakH}:00`, color: '#F59E0B' },
              { icon: TrendingDown, label: '低谷', value: `${lowH}:00`, color: '#F43F5E' },
            ].map((s) => (
              <div key={s.label} className="glass p-3 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: s.color + '12' }}>
                  <s.icon className="w-4 h-4" style={{ color: s.color }} />
                </div>
                <div>
                  <div className="text-sm font-bold">{s.value}</div>
                  <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Schedules */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold" style={{ color: 'var(--ft-text-sec)' }}>今日日程 · {totalMins > 0 ? `${Math.round(totalMins)}分钟` : '暂无'}</span>
          </div>
          <div className="space-y-2">
            {daySchedules.length === 0 && (
              <div className="text-center py-10">
                <div className="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center" style={{ background: '#F0F1F5' }}>
                  <Sunrise className="w-5 h-5" style={{ color: 'var(--ft-text-ter)' }} />
                </div>
                <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>今日暂无日程</div>
              </div>
            )}
            {daySchedules.map((s: any) => <ScheduleItem key={s.id} schedule={s} onEdit={(sched) => { setEditSchedule(sched); setEditOpen(true) }} />)}
          </div>
        </>
      ) : viewMode === 'week' ? (
        <WeekView selectedDate={selectedDate} schedules={activeSchedules} onSelectDay={(d) => { setSelectedDate(d); setViewMode('day') }} />
      ) : (
        <MonthGrid monthDate={monthCursor} schedules={activeSchedules} onSelect={(d) => { setSelectedDate(d); setViewMode('day') }} />
      )}

      <EditScheduleDialog schedule={editSchedule} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  )
}
