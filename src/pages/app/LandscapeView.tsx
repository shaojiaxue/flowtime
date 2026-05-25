import { useState, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import { format, addDays, subDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import EditScheduleDialog from '@/components/EditScheduleDialog'
import {
  Zap, Users, Moon, Coffee, Dumbbell, Briefcase,
} from 'lucide-react'

/* ─── Type Config ─── */
const TYPE_CFG: Record<string, { label: string; color: string; light: string; icon: any }> = {
  deepWork: { label: '深度工作', color: '#5468FF', light: '#E8EAFF', icon: Zap },
  meeting: { label: '会议', color: '#F43F5E', light: '#FEF0F2', icon: Users },
  recovery: { label: '休息', color: '#10B981', light: '#E6F9F0', icon: Moon },
  social: { label: '社交', color: '#8B5CF6', light: '#F3F0FE', icon: Coffee },
  exercise: { label: '运动', color: '#F59E0B', light: '#FEF7E8', icon: Dumbbell },
  other: { label: '其他', color: '#94A3B8', light: '#F1F5F9', icon: Briefcase },
}

/* ─── Weather Theme ─── */
function getWeatherTheme(hour: number) {
  if (hour >= 6 && hour < 10) return { name: '清晨', bgTop: '#FFF8F0', bgMid: '#FFF3E8', bgBot: '#FAFAFC', sunColor: '#FFB347', sunY: 25 }
  if (hour >= 10 && hour < 15) return { name: '晴朗', bgTop: '#F0F8FF', bgMid: '#E8F4FD', bgBot: '#FAFBFC', sunColor: '#FFD93D', sunY: 15 }
  if (hour >= 15 && hour < 18) return { name: '午后', bgTop: '#FFF5E6', bgMid: '#FFEDD5', bgBot: '#FAFAFC', sunColor: '#FF9F43', sunY: 40 }
  if (hour >= 18 && hour < 21) return { name: '黄昏', bgTop: '#FFF0F0', bgMid: '#FFE8E0', bgBot: '#FAFAFC', sunColor: '#FF6B6B', sunY: 65 }
  return { name: '夜晚', bgTop: '#F0F0F8', bgMid: '#E8E8F4', bgBot: '#F5F5FA', sunColor: '#A78BFA', sunY: 80 }
}

/* ═══════════════════════════════════════════
   Mountain Terrain — Category-colored peaks + Icon tooltips
   ═══════════════════════════════════════════ */

interface MSched {
  id: number; title: string; type: string; startTime: Date | string; endTime: Date | string;
  energyLevel: number; status: string;
}

function MountainTerrain({
  schedules, curve, onEdit,
}: {
  schedules: MSched[]; curve: number[]; onEdit: (s: MSched) => void;
}) {
  const theme = getWeatherTheme(new Date().getHours())
  const [hoveredId, setHoveredId] = useState<number | null>(null)

  // Build per-type density peaks
  const typePeaks = useMemo(() => {
    const hourly: Record<string, Record<number, number>> = {}
    for (const t of Object.keys(TYPE_CFG)) { hourly[t] = {}; for (let h = 0; h < 24; h++) hourly[t][h] = 0 }

    schedules.forEach((s) => {
      const sh = new Date(s.startTime).getHours()
      const eh = Math.min(new Date(s.endTime).getHours(), 23)
      for (let h = sh; h <= eh; h++) hourly[s.type][h] = (hourly[s.type][h] || 0) + 1
    })

    const result: Record<string, Array<{ h: number; x: number; height: number }>> = {}
    for (const [type, counts] of Object.entries(hourly)) {
      result[type] = Array.from({ length: 24 }, (_, h) => ({
        h, x: (h / 24) * 100 + (100 / 48),
        height: Math.min((counts[h] || 0) * 18 + 6, 70),
      }))
    }
    return result
  }, [schedules])

  // Energy curve
  const energyPath = useMemo(() =>
    curve.map((v, h) => `${(h / 24) * 100 + 2},${100 - (v / 10) * 55 - 15}`).join(' ')
    , [curve])

  // Schedule markers with positions
  const markers = useMemo(() => schedules.map((s) => {
    const sh = new Date(s.startTime).getHours()
    const sm = new Date(s.startTime).getMinutes()
    const eh = new Date(s.endTime).getHours()
    const em = new Date(s.endTime).getMinutes()
    const x = ((sh + sm / 60) / 24) * 100
    const endX = ((eh + em / 60) / 24) * 100
    const cfg = TYPE_CFG[s.type] || TYPE_CFG.other
    return { s, x, endX, cfg }
  }), [schedules])

  return (
    <div className="w-full h-full relative select-none" style={{ background: theme.bgBot }}>
      {/* SVG: background + type-colored mountains + energy curve */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        <defs>
          {Object.entries(TYPE_CFG).map(([key, cfg]) => (
            <linearGradient key={key} id={`lg-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cfg.color} stopOpacity="0.45" />
              <stop offset="100%" stopColor={cfg.color} stopOpacity="0.06" />
            </linearGradient>
          ))}
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.bgTop} />
            <stop offset="60%" stopColor={theme.bgMid} />
            <stop offset="100%" stopColor={theme.bgBot} />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect x="0" y="0" width="100" height="100" fill="url(#sky)" />
        <circle cx="88" cy={theme.sunY} r="3.5" fill={theme.sunColor} opacity="0.5" />

        {/* Grid */}
        {Array.from({ length: 25 }, (_, h) => {
          const x = (h / 24) * 100
          const major = h % 6 === 0
          return <line key={`g${h}`} x1={x} y1="0" x2={x} y2="100" stroke={major ? '#CBD5E1' : '#E2E8F0'} strokeWidth={major ? '0.3' : '0.15'} strokeDasharray={major ? 'none' : '1 2'} />
        })}

        {/* Category-colored mountain layers — back to front */}
        {Object.entries(typePeaks).map(([type, peaks]) => {
          const cfg = TYPE_CFG[type]
          if (!cfg) return null
          // Build smooth mountain path
          const active = peaks.filter((p) => p.height > 6)
          if (active.length === 0) return null
          let d = `M0,100 `
          for (const p of active) {
            d += `L${p.x - 2},100 L${p.x - 1},${100 - p.height * 0.3} L${p.x},${100 - p.height} L${p.x + 1},${100 - p.height * 0.3} L${p.x + 2},100 `
          }
          d += `L100,100 Z`
          return <path key={type} d={d} fill={`url(#lg-${type})`} stroke={cfg.color} strokeWidth="0.25" opacity="0.7" />
        })}

        {/* Energy curve */}
        <polyline points={energyPath} fill="none" stroke="#5468FF" strokeWidth="0.5" strokeDasharray="3 2" opacity="0.3" />

        {/* Time labels */}
        {[0, 6, 12, 18].map((h) => (
          <text key={`t${h}`} x={(h / 24) * 100} y="98" fill="#94A3B8" fontSize="3" textAnchor="middle">{h}</text>
        ))}
      </svg>

      {/* HTML Overlay: Icons + Tooltips */}
      <div className="absolute inset-0">
        {markers.map(({ s, x, cfg }) => {
          const Icon = cfg.icon
          const isHovered = hoveredId === s.id
          return (
            <div
              key={s.id}
              className="absolute flex flex-col items-center"
              style={{
                left: `${x}%`,
                bottom: '18%',
                transform: 'translateX(-50%)',
                zIndex: isHovered ? 20 : 10,
              }}
              onMouseEnter={() => setHoveredId(s.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onEdit(s)}
            >
              {/* Icon button */}
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-all hover:scale-110"
                style={{
                  background: cfg.color,
                  boxShadow: `0 2px 8px ${cfg.color}40`,
                }}
              >
                <Icon className="w-3 h-3 text-white" />
              </div>

              {/* Tooltip card */}
              {isHovered && (
                <div
                  className="absolute bottom-8 left-1/2 -translate-x-1/2 w-44 rounded-xl overflow-hidden"
                  style={{
                    background: '#fff',
                    border: `1.5px solid ${cfg.color}25`,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
                    animation: 'fadeInUp 0.15s ease',
                  }}
                >
                  {/* Header bar */}
                  <div className="px-3 py-2 flex items-center gap-2" style={{ background: cfg.light }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: cfg.color }} />
                    <span className="text-[11px] font-semibold truncate" style={{ color: cfg.color }}>{s.title}</span>
                  </div>
                  {/* Body */}
                  <div className="px-3 py-2 space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span style={{ color: 'var(--ft-text-ter)' }}>时间</span>
                      <span className="font-medium" style={{ color: 'var(--ft-text)' }}>
                        {format(new Date(s.startTime), 'HH:mm')}-{format(new Date(s.endTime), 'HH:mm')}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span style={{ color: 'var(--ft-text-ter)' }}>类型</span>
                      <span className="font-medium" style={{ color: cfg.color }}>{cfg.label}</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span style={{ color: 'var(--ft-text-ter)' }}>能量</span>
                      <span className="font-medium" style={{ color: 'var(--ft-text)' }}>{s.energyLevel}/10</span>
                    </div>
                  </div>
                  {/* Click hint */}
                  <div className="px-3 py-1.5 text-center" style={{ borderTop: '1px solid var(--ft-border)' }}>
                    <span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>点击查看详情</span>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Weather badge */}
      <div className="absolute top-2 right-2 px-2 py-1 rounded-lg text-[10px] font-medium pointer-events-none"
        style={{ background: 'rgba(255,255,255,0.85)', color: '#64748B', border: '1px solid #E2E8F0' }}>
        {theme.name}
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════
   Main Landscape View
   ═══════════════════════════════════════════ */

export default function LandscapeView() {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day')
  const [editSchedule, setEditSchedule] = useState<any>(null)
  const [editOpen, setEditOpen] = useState(false)

  const dayStart = new Date(selectedDate); dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(selectedDate); dayEnd.setHours(23, 59, 59, 999)
  const { data: dayData } = trpc.schedule.list.useQuery({ start: dayStart.toISOString(), end: dayEnd.toISOString() })
  const { data: profile } = trpc.energy.get.useQuery()

  const curve = useMemo(() => {
    return profile?.energyCurve ? (profile.energyCurve as string).split(',').map(Number) : Array(24).fill(5)
  }, [profile])

  const activeSchedules = useMemo(() =>
    (dayData ?? []).filter((s: any) => ['scheduled', 'completed'].includes(s.status))
    , [dayData])

  const goToday = () => setSelectedDate(new Date())
  const goPrev = () => setSelectedDate((d) => viewMode === 'day' ? subDays(d, 1) : addDays(d, -7))
  const goNext = () => setSelectedDate((d) => viewMode === 'day' ? addDays(d, 1) : addDays(d, 7))

  return (
    <div style={{ animation: 'fadeInUp 0.3s ease' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>时间景观</h1>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--ft-text-ter)' }}>
            {format(selectedDate, 'M月d日 EEEE', { locale: zhCN })}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={goPrev} className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text-sec)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button onClick={goToday} className="px-2.5 h-7 rounded-lg text-[11px] font-medium transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text)' }}>今天</button>
          <button onClick={goNext} className="w-7 h-7 rounded-lg flex items-center justify-center transition-all hover:shadow-sm" style={{ border: '1px solid var(--ft-border)', color: 'var(--ft-text-sec)' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
      </div>

      {/* View tabs */}
      <div className="flex gap-1 p-0.5 rounded-xl mb-4" style={{ background: '#F0F1F5', width: 'fit-content' }}>
        {[{ k: 'day' as const, l: '日' }, { k: 'week' as const, l: '周' }, { k: 'month' as const, l: '月' }].map((v) => (
          <button key={v.k} onClick={() => setViewMode(v.k)}
            className="px-3 py-1 rounded-lg text-[11px] font-semibold transition-all"
            style={{ background: viewMode === v.k ? '#fff' : 'transparent', color: viewMode === v.k ? 'var(--ft-text)' : 'var(--ft-text-ter)', boxShadow: viewMode === v.k ? '0 1px 2px rgba(0,0,0,0.06)' : 'none' }}>
            {v.l}
          </button>
        ))}
      </div>

      {/* Terrain */}
      <div className="rounded-2xl overflow-hidden mb-4 relative" style={{ border: '1px solid var(--ft-border)', height: 320 }}>
        <MountainTerrain
          schedules={activeSchedules}
          curve={curve}
          onEdit={(s) => { setEditSchedule(s); setEditOpen(true) }}
        />
      </div>

      {/* Legend */}
      <div className="flex gap-3 flex-wrap mb-4 px-1">
        {Object.entries(TYPE_CFG).map(([key, cfg]) => {
          const Icon = cfg.icon
          return (
            <div key={key} className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: cfg.color }}>
                <Icon className="w-2.5 h-2.5 text-white" />
              </div>
              <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{cfg.label}</span>
            </div>
          )
        })}
      </div>

      {/* Schedule list */}
      <div className="space-y-2">
        {activeSchedules.length === 0 && (
          <div className="text-center py-8 text-sm" style={{ color: 'var(--ft-text-ter)' }}>
            <div className="text-2xl mb-2">🏔</div>
            景观为空，添加日程后将显示时间地形
          </div>
        )}
        {activeSchedules.map((s: any) => {
          const cfg = TYPE_CFG[s.type] || TYPE_CFG.other
          const start = new Date(s.startTime)
          const end = new Date(s.endTime)
          return (
            <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all hover:shadow-sm"
              style={{ background: cfg.light, border: '1px solid var(--ft-border)' }}
              onClick={() => { setEditSchedule(s); setEditOpen(true) }}>
              <div className="w-1 h-8 rounded-full" style={{ background: cfg.color }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{cfg.label} {s.title}</div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{format(start, 'HH:mm')} - {format(end, 'HH:mm')}</div>
              </div>
              <div className="text-[10px] px-2 py-0.5 rounded-md" style={{ background: `${cfg.color}15`, color: cfg.color }}>
                {Math.round((end.getTime() - start.getTime()) / 60000)}m
              </div>
            </div>
          )
        })}
      </div>

      <EditScheduleDialog schedule={editSchedule} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  )
}
