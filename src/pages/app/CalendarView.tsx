import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { trpc } from '@/providers/trpc'
import { format, startOfDay, endOfDay } from '@/lib/date-utils'

const typeColors: Record<string, string> = {
  deepWork: '#4F6EF7',
  meeting: '#FF6B8A',
  recovery: '#36D6B5',
  social: '#A78BFA',
  exercise: '#FFB347',
  other: '#6B7280',
}

const typeLabels: Record<string, string> = {
  deepWork: '深度工作',
  meeting: '会议',
  recovery: '恢复',
  social: '社交',
  exercise: '运动',
  other: '其他',
}

const typeIcons: Record<string, string> = {
  deepWork: '💻',
  meeting: '📞',
  recovery: '🫁',
  social: '☕',
  exercise: '🏃',
  other: '📝',
}

function EnergyBar({ curve, dayIndex }: { curve: number[]; dayIndex: number }) {
  const days = ['一', '二', '三', '四', '五', '六', '日']
  const colors = ['#4F6EF7', '#8BA3FF', '#4F6EF7', '#FF6B8A', '#A78BFA', '#36D6B5', '#FFB347']

  return (
    <div className="energy-bar-container mb-4">
      {days.map((d, i) => {
        const val = curve[i * 3 + 1] ?? 5
        const height = Math.max(8, (val / 10) * 100)
        const isActive = i === dayIndex
        return (
          <div key={d} className="energy-bar-col">
            <div
              className="energy-bar-fill w-full transition-all duration-500"
              style={{
                height: `${height}%`,
                background: isActive
                  ? `linear-gradient(180deg, ${colors[i]}, ${colors[i]}88)`
                  : `linear-gradient(180deg, ${colors[i]}44, ${colors[i]}22)`,
                boxShadow: isActive ? `0 0 12px ${colors[i]}44` : 'none',
              }}
            />
            <span className="text-[10px] font-medium" style={{
              color: isActive ? colors[i] : 'var(--ft-text-ter)',
            }}>{d}</span>
          </div>
        )
      })}
    </div>
  )
}

function ScheduleItem({ schedule }: { schedule: { id: number; title: string; startTime: Date; endTime: Date; type: string; hasBreathGap: boolean; location: string | null; energyLevel: number } }) {
  const color = typeColors[schedule.type] || '#6B7280'
  const utils = trpc.useUtils()
  const deleteMutation = trpc.schedule.delete.useMutation({
    onSuccess: () => utils.schedule.list.invalidate(),
  })
  const updateMutation = trpc.schedule.update.useMutation({
    onSuccess: () => utils.schedule.list.invalidate(),
  })

  const start = new Date(schedule.startTime)
  const end = new Date(schedule.endTime)
  const duration = (end.getTime() - start.getTime()) / 60000 // minutes

  return (
    <div className="flex gap-3 items-start group">
      {/* Time column */}
      <div className="text-right min-w-[50px] pt-1">
        <div className="text-xs font-medium">{format(start, 'HH:mm')}</div>
        <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(end, 'HH:mm')}</div>
      </div>

      {/* Connector line */}
      <div className="flex flex-col items-center pt-1">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
        <div className="w-px flex-1 min-h-[20px]" style={{ background: 'rgba(255,255,255,0.06)' }} />
      </div>

      {/* Card */}
      <div className="flex-1 pb-3">
        <div
          className="p-3 rounded-xl transition-all duration-200 hover:translate-x-0.5 cursor-pointer"
          style={{
            background: `${color}15`,
            borderLeft: `3px solid ${color}`,
          }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-semibold">{typeIcons[schedule.type]} {schedule.title}</span>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => updateMutation.mutate({ id: schedule.id, status: 'completed' })}
                className="text-xs px-2 py-0.5 rounded-md"
                style={{ background: 'rgba(54,214,181,0.2)', color: 'var(--ft-accent2)' }}
              >✓</button>
              <button
                onClick={() => deleteMutation.mutate({ id: schedule.id })}
                className="text-xs px-2 py-0.5 rounded-md"
                style={{ background: 'rgba(255,107,138,0.2)', color: 'var(--ft-accent)' }}
              >✕</button>
            </div>
          </div>
          {schedule.location && (
            <div className="text-[10px] mb-1" style={{ color: 'var(--ft-text-ter)' }}>
              📍 {schedule.location}
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="text-[10px] px-1.5 py-0.5 rounded-md" style={{ background: `${color}20`, color }}>
              {typeLabels[schedule.type]}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
              {duration >= 60 ? `${Math.floor(duration / 60)}h${duration % 60}m` : `${duration}m`}
            </span>
            <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
              ⚡ {schedule.energyLevel}/10
            </span>
          </div>
        </div>

        {/* Breath gap indicator */}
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

export default function CalendarView() {
  const navigate = useNavigate()
  const [selectedDate, setSelectedDate] = useState(new Date())

  // Query energy profile
  const { data: profile } = trpc.energy.get.useQuery()

  // Query schedules for selected date
  const dayStart = startOfDay(selectedDate)
  const dayEnd = endOfDay(selectedDate)
  const { data: scheduleList, isLoading } = trpc.schedule.list.useQuery({
    start: dayStart.toISOString(),
    end: dayEnd.toISOString(),
  })

  const curve = (profile?.energyCurve as number[] | null) ?? [5, 5, 5, 5, 5, 5, 6, 7, 8, 9, 9, 8, 7, 6, 6, 7, 8, 7, 6, 5, 4, 4, 3, 3]
  const dayIndex = selectedDate.getDay() === 0 ? 6 : selectedDate.getDay() - 1

  // Calculate energy insights
  const { peakHour, lowHour } = useMemo(() => {
    const peak = curve.indexOf(Math.max(...curve))
    const low = curve.indexOf(Math.min(...curve))
    return { peakHour: peak, lowHour: low }
  }, [curve])

  // Schedule count
  const scheduleCount = scheduleList?.length ?? 0
  const meetingCount = scheduleList?.filter(s => s.type === 'meeting').length ?? 0

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
            {format(selectedDate, 'M月d日')}
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
            {format(selectedDate, 'EEEE')} · {scheduleCount}个日程
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSelectedDate(new Date())}
            className="px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ background: 'var(--ft-glass)', border: '1px solid var(--ft-glass-border)' }}
          >
            今天
          </button>
          <button
            onClick={() => navigate('/app/ai')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
            style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}
          >
            + 新建
          </button>
        </div>
      </div>

      {/* Breath indicator */}
      {meetingCount >= 2 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-4" style={{
          background: 'rgba(54,214,181,0.08)',
          border: '1px solid rgba(54,214,181,0.15)',
        }}>
          <span className="text-sm" style={{ animation: 'breathe 3s ease-in-out infinite' }}>◎</span>
          <span className="text-xs" style={{ color: 'var(--ft-accent2)' }}>
            今日有 {meetingCount} 个会议，已自动插入 {meetingCount - 1} 段呼吸间隙
          </span>
        </div>
      )}

      {/* Energy Bar */}
      <div className="glass p-4 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium" style={{ color: 'var(--ft-text-sec)' }}>本周能量趋势</span>
          <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
            峰值 {peakHour}:00 · 低谷 {lowHour}:00
          </span>
        </div>
        <EnergyBar curve={curve} dayIndex={dayIndex} />
      </div>

      {/* Today's energy status */}
      <div className="glass p-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{
            background: 'rgba(79,110,247,0.15)',
          }}>⚡</div>
          <div className="flex-1">
            <div className="text-sm font-semibold">
              今日能量峰值在 {peakHour}:00
            </div>
            <div className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>
              {scheduleCount === 0
                ? '暂无日程，建议安排深度工作在能量峰值时段'
                : `${scheduleCount} 个日程已安排，能量匹配度 ${meetingCount > 0 ? '良好' : '优秀'}`}
            </div>
          </div>
        </div>
      </div>

      {/* Schedule List */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--ft-text-sec)' }}>
            今日日程
          </h2>
          <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
            {scheduleList?.reduce((acc, s) => acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 3600000, 0).toFixed(1) ?? 0}h
          </span>
        </div>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="text-sm" style={{ color: 'var(--ft-text-ter)' }}>加载中...</div>
          </div>
        ) : scheduleList && scheduleList.length > 0 ? (
          <div>
            {scheduleList.map((schedule) => (
              <ScheduleItem key={schedule.id} schedule={schedule} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 glass">
            <div className="text-2xl mb-2">🌊</div>
            <div className="text-sm mb-1">今日暂无日程</div>
            <div className="text-xs mb-3" style={{ color: 'var(--ft-text-ter)' }}>
              用自然语言创建你的第一个日程
            </div>
            <button
              onClick={() => navigate('/app/ai')}
              className="px-4 py-2 rounded-full text-xs font-medium text-white"
              style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}
            >
              让 AI 帮你安排
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
