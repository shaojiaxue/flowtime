import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { trpc } from '@/providers/trpc'
import { format, startOfDay, endOfDay, startOfWeek, addDays, isSameDay } from '@/lib/date-utils'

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

/* ─── Week Strip ─── */
function WeekStrip({ selectedDate, onSelect, scheduleMap, curve }: {
  selectedDate: Date; onSelect: (d: Date) => void
  scheduleMap: Map<string, number>; curve: number[]
}) {
  const weekStart = startOfWeek(selectedDate)
  const weekDates = useMemo(() =>
    Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  )
  const today = new Date()

  return (
    <div className="glass p-3 mb-4">
      <div className="flex justify-between items-center mb-2">
        <span className="text-[10px] font-medium" style={{ color: 'var(--ft-text-ter)' }}>{format(weekDates[0], 'M月d日')} - {format(weekDates[6], 'M月d日')}</span>
        <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>点击切换日期</span>
      </div>
      <div className="flex gap-1">
        {weekDates.map((d) => {
          const key = format(d, 'yyyy-MM-dd')
          const count = scheduleMap.get(key) ?? 0
          const isSel = isSameDay(d, selectedDate)
          const isToday = isSameDay(d, today)
          const energy = curve[(d.getDay() === 0 ? 6 : d.getDay() - 1) * 3 + 1] ?? 5

          return (
            <button
              key={key}
              onClick={() => onSelect(d)}
              className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all"
              style={{
                background: isSel ? 'rgba(79,110,247,0.2)' : isToday ? 'rgba(255,255,255,0.04)' : 'transparent',
                border: isSel ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent',
              }}
            >
              <span className="text-[9px]" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text-ter)' }}>
                {['一','二','三','四','五','六','日'][d.getDay() === 0 ? 6 : d.getDay() - 1]}
              </span>
              <span className="text-xs font-bold" style={{ color: isSel ? 'var(--ft-primary-light)' : 'var(--ft-text)' }}>{d.getDate()}</span>
              {/* Energy dot */}
              <div className="w-1 h-1 rounded-full" style={{
                background: energy >= 8 ? 'var(--ft-primary)' : energy >= 5 ? 'var(--ft-accent3)' : 'var(--ft-accent)',
                opacity: count > 0 ? 1 : 0.2,
              }} />
              {/* Schedule count */}
              {count > 0 && (
                <span className="text-[8px] font-bold" style={{ color: 'var(--ft-primary-light)' }}>{count}</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ─── Energy Bar for selected day ─── */
function DayEnergyBar({ curve, date }: { curve: number[]; date: Date }) {
  const hourLabels = [6, 9, 12, 15, 18, 21]

  return (
    <div className="glass p-4 mb-4">
      <div className="flex justify-between items-center mb-3">
        <span className="text-xs font-medium" style={{ color: 'var(--ft-text-sec)' }}>{format(date, 'M月d日')} 能量曲线</span>
        <div className="flex gap-3 text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{background:'var(--ft-primary)'}}/>高峰</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{background:'var(--ft-accent3)'}}/>平稳</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full inline-block" style={{background:'var(--ft-accent)'}}/>低谷</span>
        </div>
      </div>
      <div className="flex gap-[2px] h-16 items-end">
        {curve.map((v, i) => {
          const h = (i * 24) / curve.length // approximate hour
          const isDaytime = h >= 6 && h <= 22
          const height = Math.max(3, (v / 10) * 100)
          const barColor = v >= 8 ? 'var(--ft-primary)' : v >= 5 ? 'var(--ft-accent3)' : 'var(--ft-accent)'
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
              <div className="w-full rounded-t-sm transition-all duration-300" style={{
                height: `${height}%`,
                background: isDaytime ? `${barColor}44` : `${barColor}22`,
                borderTop: `1px solid ${barColor}66`,
              }} />
              {/* Tooltip */}
              <div className="absolute -top-6 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] px-1.5 py-0.5 rounded" style={{ background: 'var(--ft-glass)', color: 'var(--ft-text-sec)', whiteSpace: 'nowrap' }}>
                {Math.round(h)}:00 · {v}/10
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex justify-between mt-1">
        {hourLabels.map(h => (
          <span key={h} className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>{h}:00</span>
        ))}
      </div>
    </div>
  )
}

/* ─── Schedule Item ─── */
function ScheduleItem({ schedule }: { schedule: { id: number; title: string; startTime: Date; endTime: Date; type: string; hasBreathGap: boolean; location: string | null; energyLevel: number; status: string } }) {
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
        <div className="p-3 rounded-xl transition-all duration-200 hover:translate-x-0.5 relative overflow-hidden" style={{
          background: isCompleted ? 'rgba(255,255,255,0.02)' : `${color}15`,
          borderLeft: `3px solid ${isCompleted ? 'var(--ft-text-ter)' : color}`,
        }}>
          {isCompleted && <div className="absolute inset-0 opacity-30" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.02))' }} />}
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold" style={isCompleted ? { color: 'var(--ft-text-ter)', textDecoration: 'line-through' } : undefined}>{typeIcons[schedule.type]} {schedule.title}</span>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {!isCompleted && (
                <button onClick={() => updateMutation.mutate({ id: schedule.id, status: 'completed' })} className="text-xs px-2 py-0.5 rounded-md" style={{ background: 'rgba(54,214,181,0.2)', color: 'var(--ft-accent2)' }}>✓</button>
              )}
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
  const [selectedDate, setSelectedDate] = useState(new Date())

  // Energy profile
  const { data: profile } = trpc.energy.get.useQuery()
  const curve = (profile?.energyCurve as number[] | null) ?? [3,3,3,4,5,6,7,8,9,9,8,7,6,6,7,8,7,6,5,4,4,3,3,3]

  // Fetch a week of schedules for the strip
  const weekStart = startOfWeek(selectedDate)
  const weekEnd = addDays(weekStart, 6)
  const { data: weekSchedules } = trpc.schedule.list.useQuery({
    start: startOfDay(weekStart).toISOString(),
    end: endOfDay(weekEnd).toISOString(),
  })

  // Fetch selected day's schedules
  const { data: daySchedules, isLoading } = trpc.schedule.list.useQuery({
    start: startOfDay(selectedDate).toISOString(),
    end: endOfDay(selectedDate).toISOString(),
  })

  // Build schedule count map for week strip
  const scheduleMap = useMemo(() => {
    const map = new Map<string, number>()
    weekSchedules?.forEach(s => {
      const key = format(new Date(s.startTime), 'yyyy-MM-dd')
      map.set(key, (map.get(key) ?? 0) + 1)
    })
    return map
  }, [weekSchedules])

  const scheduleCount = daySchedules?.length ?? 0
  const meetingCount = daySchedules?.filter(s => s.type === 'meeting').length ?? 0

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Title */}
      <div className="mb-2">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>能量日历</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>选择日期查看能量分布和日程</p>
      </div>

      {/* Date Navigator */}
      <DateNavigator date={selectedDate} onChange={setSelectedDate} />

      {/* Week Strip */}
      <WeekStrip selectedDate={selectedDate} onSelect={setSelectedDate} scheduleMap={scheduleMap} curve={curve} />

      {/* Breath indicator */}
      {meetingCount >= 2 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-4" style={{ background: 'rgba(54,214,181,0.08)', border: '1px solid rgba(54,214,181,0.15)' }}>
          <span className="text-sm" style={{ animation: 'breathe 3s ease-in-out infinite' }}>◎</span>
          <span className="text-xs" style={{ color: 'var(--ft-accent2)' }}>今日有 {meetingCount} 个会议，已插入 {meetingCount - 1} 段呼吸间隙</span>
        </div>
      )}

      {/* Day Energy Bar */}
      <DayEnergyBar curve={curve} date={selectedDate} />

      {/* Daily insight */}
      <div className="glass p-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: 'rgba(79,110,247,0.15)' }}>⚡</div>
          <div className="flex-1">
            <div className="text-sm font-semibold">能量峰值 {curve.indexOf(Math.max(...curve))}:00 · 低谷 {curve.indexOf(Math.min(...curve))}:00</div>
            <div className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>
              {scheduleCount === 0 ? `${format(selectedDate, 'M月d日')} 暂无日程，建议安排深度工作在能量峰值时段` : `${scheduleCount} 个日程已安排`}
            </div>
          </div>
        </div>
      </div>

      {/* Schedule List */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--ft-text-sec)' }}>
            {format(selectedDate, 'M月d日')} 日程
          </h2>
          <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
            {daySchedules?.reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0).toFixed(1) ?? 0}h
          </span>
        </div>

        {isLoading ? (
          <div className="text-center py-8"><div className="text-sm" style={{ color: 'var(--ft-text-ter)' }}>加载中...</div></div>
        ) : daySchedules && daySchedules.length > 0 ? (
          <div>{daySchedules.map(s => <ScheduleItem key={s.id} schedule={s} />)}</div>
        ) : (
          <div className="text-center py-12 glass">
            <div className="text-2xl mb-2">🌊</div>
            <div className="text-sm mb-1">{format(selectedDate, 'M月d日')} 暂无日程</div>
            <div className="text-xs mb-3" style={{ color: 'var(--ft-text-ter)' }}>用自然语言创建你的第一个日程</div>
            <button onClick={() => navigate('/app/ai')} className="px-4 py-2 rounded-full text-xs font-medium text-white" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>让 AI 帮你安排</button>
          </div>
        )}
      </div>
    </div>
  )
}
