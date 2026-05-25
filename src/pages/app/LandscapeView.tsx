import { useState, useMemo, useCallback } from 'react'
import { trpc } from '@/providers/trpc'
import { format, startOfWeek, addDays, subDays } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import EditScheduleDialog from '@/components/EditScheduleDialog'

/* ─── Type Config ─── */
const TYPE_CFG: Record<string, { label: string; short: string; color: string; light: string; gradient: string }> = {
  deepWork: { label: '深度工作', short: '⚡', color: '#4F6EF7', light: '#DBE0FE', gradient: 'url(#g-deepWork)' },
  meeting: { label: '会议', short: '👥', color: '#F43F5E', light: '#FDD8DD', gradient: 'url(#g-meeting)' },
  recovery: { label: '休息', short: '😌', color: '#10B981', light: '#D1F7E9', gradient: 'url(#g-recovery)' },
  social: { label: '社交', short: '☕', color: '#8B5CF6', light: '#EDE9FE', gradient: 'url(#g-social)' },
  exercise: { label: '运动', short: '🏃', color: '#F59E0B', light: '#FEF3C7', gradient: 'url(#g-exercise)' },
  other: { label: '其他', short: '📝', color: '#94A3B8', light: '#F1F5F9', gradient: 'url(#g-other)' },
}

/* ─── Weather Theme ─── */
function getWeatherTheme(hour: number) {
  if (hour >= 6 && hour < 10) return {
    name: '清晨', bgTop: '#FFF8F0', bgMid: '#FFF3E8', bgBot: '#FAFAFC',
    sunColor: '#FFB347', sunY: 25, sky: '#FFF8F0',
  }
  if (hour >= 10 && hour < 15) return {
    name: '晴朗', bgTop: '#F0F8FF', bgMid: '#E8F4FD', bgBot: '#FAFBFC',
    sunColor: '#FFD93D', sunY: 15, sky: '#F0F8FF',
  }
  if (hour >= 15 && hour < 18) return {
    name: '午后', bgTop: '#FFF5E6', bgMid: '#FFEDD5', bgBot: '#FAFAFC',
    sunColor: '#FF9F43', sunY: 40, sky: '#FFF5E6',
  }
  if (hour >= 18 && hour < 21) return {
    name: '黄昏', bgTop: '#FFF0F0', bgMid: '#FFE8E0', bgBot: '#FAFAFC',
    sunColor: '#FF6B6B', sunY: 65, sky: '#FFF0F0',
  }
  return {
    name: '夜晚', bgTop: '#F0F0F8', bgMid: '#E8E8F4', bgBot: '#F5F5FA',
    sunColor: '#A78BFA', sunY: 80, sky: '#F0F0F8',
  }
}

/* ═══════════════════════════════════════════
   Mountain Terrain — Core Visual Component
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

  // Build mountain peaks from schedule density per hour
  const peaks = useMemo(() => {
    const hourly: Record<number, { count: number; types: string[]; ids: number[] }> = {}
    for (let h = 0; h < 24; h++) hourly[h] = { count: 0, types: [], ids: [] }

    schedules.forEach((s) => {
      const sh = new Date(s.startTime).getHours()
      const eh = Math.min(new Date(s.endTime).getHours(), 23)
      for (let h = sh; h <= eh; h++) {
        hourly[h].count += 1
        hourly[h].types.push(s.type)
        hourly[h].ids.push(s.id)
      }
    })

    return Array.from({ length: 24 }, (_, h) => {
      const d = hourly[h]
      const height = Math.min(d.count * 22 + 8, 85) // density → height, max 85%
      const dominant = d.types.length > 0
        ? d.types.sort((a, b) => d.types.filter((t) => t === b).length - d.types.filter((t) => t === a).length)[0]
        : 'other'
      const cfg = TYPE_CFG[dominant] || TYPE_CFG.other
      const x = (h / 24) * 100
      return { h, x, height, count: d.count, dominant, cfg, ids: d.ids }
    })
  }, [schedules])

  // Mountain path: smooth curve through peaks
  const mountainPath = useMemo(() => {
    if (peaks.length === 0) return ''
    const pts = peaks.map((p) => ({ x: p.x + (100 / 24 / 2), y: 100 - p.height }))
    // Build smooth bezier path
    let d = `M0,100 L${pts[0].x},${pts[0].y} `
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1]
      const curr = pts[i]
      const cpx = (prev.x + curr.x) / 2
      d += `C${cpx},${prev.y} ${cpx},${curr.y} ${curr.x},${curr.y} `
    }
    d += `L100,100 Z`
    return d
  }, [peaks])

  // Energy curve path
  const energyPath = useMemo(() => {
    const pts = curve.map((v, h) => `${(h / 24) * 100 + 2},${100 - (v / 10) * 60 - 10}`).join(' ')
    return pts
  }, [curve])

  const handleClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget
    const rect = svg.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const hour = Math.floor((x / 100) * 24)
    // Find schedule closest to this hour
    const closest = schedules
      .map((s) => ({
        s,
        dist: Math.abs(new Date(s.startTime).getHours() - hour),
      }))
      .sort((a, b) => a.dist - b.dist)[0]
    if (closest && closest.dist <= 2) {
      onEdit(closest.s)
    }
  }, [schedules, onEdit])

  return (
    <div className="w-full h-full relative" style={{ background: theme.bgBot }}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full h-full"
        style={{ cursor: 'pointer' }}
        onClick={handleClick}
      >
        <defs>
          {/* Gradients per type */}
          {Object.entries(TYPE_CFG).map(([key, cfg]) => (
            <linearGradient key={key} id={`g-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cfg.color} stopOpacity="0.5" />
              <stop offset="50%" stopColor={cfg.color} stopOpacity="0.2" />
              <stop offset="100%" stopColor={cfg.light} stopOpacity="0.05" />
            </linearGradient>
          ))}
          {/* Sky gradient */}
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.bgTop} />
            <stop offset="50%" stopColor={theme.bgMid} />
            <stop offset="100%" stopColor={theme.bgBot} />
          </linearGradient>
        </defs>

        {/* Sky background */}
        <rect x="0" y="0" width="100" height="100" fill="url(#sky)" />

        {/* Sun/Moon */}
        <circle cx="85" cy={theme.sunY} r="4" fill={theme.sunColor} opacity="0.6" />

        {/* Grid lines */}
        {Array.from({ length: 25 }, (_, h) => {
          const x = (h / 24) * 100
          const isMajor = h % 6 === 0
          return (
            <line key={`g${h}`} x1={x} y1="0" x2={x} y2="100"
              stroke={isMajor ? '#CBD5E1' : '#E2E8F0'}
              strokeWidth={isMajor ? '0.35' : '0.15'}
              strokeDasharray={isMajor ? 'none' : '1 2'}
            />
          )
        })}
        {[30, 50, 70].map((y) => (
          <line key={`gh${y}`} x1="0" y1={y} x2="100" y2={y}
            stroke="#E2E8F0" strokeWidth="0.15" strokeDasharray="2 3" />
        ))}

        {/* Layered mountain ranges (back to front) */}
        {['other', 'recovery', 'social', 'exercise', 'meeting', 'deepWork'].map((type, layerIdx) => {
          const layerPeaks = peaks.map((p) => ({
            ...p,
            h: p.dominant === type ? p.height : p.height * 0.3, // non-dominant types show as background
          }))
          const pts = layerPeaks.map((p) => ({ x: p.x + 2, y: 100 - p.h * (1 - layerIdx * 0.08) }))
          if (pts.length === 0) return null

          let d = `M0,100 L${pts[0].x},${pts[0].y} `
          for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1], curr = pts[i]
            const cpx = (prev.x + curr.x) / 2
            d += `C${cpx},${prev.y} ${cpx},${curr.y} ${curr.x},${curr.y} `
          }
          d += `L100,100 Z`

          return (
            <path key={type} d={d}
              fill={TYPE_CFG[type]?.gradient || 'url(#g-other)'}
              stroke={TYPE_CFG[type]?.color}
              strokeWidth="0.3"
              opacity={0.4 + (5 - layerIdx) * 0.1}
            />
          )
        })}

        {/* Main mountain silhouette */}
        {mountainPath && (
          <path d={mountainPath}
            fill="url(#sky)"
            stroke="#94A3B8"
            strokeWidth="0.5"
            opacity="0.15"
          />
        )}

        {/* Energy curve overlay */}
        <polyline points={energyPath} fill="none" stroke="#4F6EF7" strokeWidth="0.6"
          strokeDasharray="3 2" opacity="0.35" />

        {/* Peak dots */}
        {peaks.filter((p) => p.count > 0).map((p) => (
          <circle key={`pd${p.h}`} cx={p.x + 2} cy={100 - p.height} r="1.2"
            fill={p.cfg.color} opacity="0.8" />
        ))}

        {/* Schedule labels on peaks */}
        {schedules.map((s) => {
          const sh = new Date(s.startTime).getHours()
          const sm = new Date(s.startTime).getMinutes()
          const peak = peaks[sh]
          if (!peak) return null
          const cfg = TYPE_CFG[s.type] || TYPE_CFG.other
          const x = (sh + sm / 60) / 24 * 100
          const y = 100 - peak.height - 5
          return (
            <text key={`tl${s.id}`} x={x} y={Math.max(y, 8)}
              fill={cfg.color} fontSize="2.8" fontWeight="600"
              textAnchor="middle" fontFamily="Inter, sans-serif"
            >
              {cfg.short}{s.title.slice(0, 3)}
            </text>
          )
        })}

        {/* X-axis time labels */}
        {[0, 4, 8, 12, 16, 20].map((h) => (
          <text key={`tx${h}`} x={(h / 24) * 100} y="97"
            fill="#94A3B8" fontSize="3.2" textAnchor="middle"
            fontFamily="Inter, sans-serif"
          >
            {h}:00
          </text>
        ))}
      </svg>

      {/* Weather badge */}
      <div className="absolute top-2 right-2 px-2 py-1 rounded-lg text-[10px] font-medium"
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
  const { data: dayData } = trpc.schedule.list.useQuery({
    start: dayStart.toISOString(),
    end: dayEnd.toISOString(),
  })
  const { data: profile } = trpc.energy.get.useQuery()

  const curve = useMemo(() => {
    return profile?.energyCurve
      ? (profile.energyCurve as string).split(',').map(Number)
      : Array(24).fill(5)
  }, [profile])

  const activeSchedules = useMemo(() => {
    return (dayData ?? []).filter((s) => ['scheduled', 'completed'].includes(s.status))
  }, [dayData])

  // Date navigation
  const goToday = () => setSelectedDate(new Date())
  const goPrev = () => setSelectedDate((d) => viewMode === 'day' ? subDays(d, 1) : addDays(d, -7))
  const goNext = () => setSelectedDate((d) => viewMode === 'day' ? addDays(d, 1) : addDays(d, 7))

  // Compute time range label
  const rangeLabel = useMemo(() => {
    if (viewMode === 'day') return format(selectedDate, 'M月d日 EEEE', { locale: zhCN })
    const ws = startOfWeek(selectedDate, { weekStartsOn: 1 })
    const we = addDays(ws, 6)
    return `${format(ws, 'M月d日', { locale: zhCN })} - ${format(we, 'M月d日', { locale: zhCN })}`
  }, [selectedDate, viewMode])

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>时间景观</h1>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ft-text-ter)' }}>{rangeLabel}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={goPrev} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', color: 'var(--ft-text-sec)' }}>‹</button>
            <button onClick={goToday} className="px-3 h-8 rounded-lg text-xs font-medium" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', color: 'var(--ft-text)' }}>今天</button>
            <button onClick={goNext} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', color: 'var(--ft-text-sec)' }}>›</button>
          </div>
        </div>

        {/* View mode tabs */}
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
          {[
            { key: 'day' as const, label: '日', desc: '山峰' },
            { key: 'week' as const, label: '周', desc: '山脉' },
          ].map((v) => (
            <button key={v.key} onClick={() => setViewMode(v.key)}
              className="flex-1 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                background: viewMode === v.key ? '#FFFFFF' : 'transparent',
                color: viewMode === v.key ? 'var(--ft-primary)' : 'var(--ft-text-ter)',
                boxShadow: viewMode === v.key ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}>
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mountain Terrain */}
      <div className="rounded-2xl overflow-hidden mb-4" style={{ border: '1px solid #E2E8F0', height: 320 }}>
        <MountainTerrain
          schedules={activeSchedules}
          curve={curve}
          onEdit={(s) => { setEditSchedule(s); setEditOpen(true) }}
        />
      </div>

      {/* Legend */}
      <div className="flex gap-3 flex-wrap mb-4 px-1">
        {Object.entries(TYPE_CFG).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ background: cfg.color }} />
            <span className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{cfg.label}</span>
          </div>
        ))}
      </div>

      {/* Schedule list */}
      <div className="space-y-2">
        {activeSchedules.length === 0 && (
          <div className="text-center py-8 text-sm" style={{ color: 'var(--ft-text-ter)' }}>
            <div className="text-2xl mb-2">🏔</div>
            景观为空，添加日程后将显示时间地形
          </div>
        )}
        {activeSchedules.map((s) => {
          const cfg = TYPE_CFG[s.type] || TYPE_CFG.other
          const start = new Date(s.startTime)
          const end = new Date(s.endTime)
          return (
            <div key={s.id}
              className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all hover:shadow-sm"
              style={{ background: cfg.light, border: '1px solid #E2E8F0' }}
              onClick={() => { setEditSchedule(s); setEditOpen(true) }}>
              <div className="w-1 h-8 rounded-full" style={{ background: cfg.color }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{cfg.short} {s.title}</div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
                  {format(start, 'HH:mm')} - {format(end, 'HH:mm')}
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-md font-medium" style={{ background: cfg.light, color: cfg.color }}>
                {Math.round((end.getTime() - start.getTime()) / 60000)}m
              </span>
            </div>
          )
        })}
      </div>

      {/* Edit Dialog */}
      <EditScheduleDialog schedule={editSchedule} open={editOpen} onOpenChange={setEditOpen} />
    </div>
  )
}
