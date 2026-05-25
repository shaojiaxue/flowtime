import { useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import { startOfWeek } from '@/lib/date-utils'

export default function InsightView() {
  const weekStart = useMemo(() => startOfWeek(new Date()), [])
  const { data: weekly, isLoading } = trpc.insight.weekly.useQuery({
    weekStart: weekStart.toISOString(),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-sm" style={{ color: 'var(--ft-text-ter)' }}>分析中...</div>
      </div>
    )
  }

  const data = weekly ?? {
    totalHours: 0,
    deepWorkHours: 0,
    meetingHours: 0,
    breathGaps: 0,
    scheduleCount: 0,
    energyMatchRate: 0,
    dailyDistribution: Array(7).fill(null).map((_, i) => ({
      day: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'][i],
      hours: 0,
      deepWork: 0,
      meetings: 0,
    })),
    typeBreakdown: [
      { type: '深度工作', hours: 0, color: '#4F6EF7' },
      { type: '会议', hours: 0, color: '#FF6B8A' },
      { type: '恢复', hours: 0, color: '#36D6B5' },
      { type: '社交', hours: 0, color: '#A78BFA' },
      { type: '其他', hours: 0, color: '#FFB347' },
    ],
  }

  const maxDailyHours = Math.max(...data.dailyDistribution.map(d => d.hours), 1)

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>时间洞察</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--ft-text-sec)' }}>
          本周数据报告 · {data.totalHours}h 总计
        </p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {[
          { label: '深度工作', value: `${data.deepWorkHours}h`, color: 'var(--ft-primary-light)', change: data.deepWorkHours > 0 ? '↑ 核心产出' : '—' },
          { label: '能量匹配度', value: `${data.energyMatchRate}%`, color: 'var(--ft-accent2)', change: data.energyMatchRate > 50 ? '良好' : '待提升' },
          { label: '会议负荷', value: `${data.meetingHours}h`, color: 'var(--ft-accent)', change: data.meetingHours > 20 ? '偏高' : '合理' },
          { label: '呼吸间隙', value: `${data.breathGaps}`, color: 'var(--ft-accent3)', change: '自动插入' },
        ].map((m) => (
          <div key={m.label} className="glass p-4">
            <div className="text-xs mb-1" style={{ color: 'var(--ft-text-sec)' }}>{m.label}</div>
            <div className="text-2xl font-bold" style={{ color: m.color, fontFamily: 'var(--font-display)' }}>
              {m.value}
            </div>
            <div className="text-[10px] mt-1" style={{ color: 'var(--ft-text-ter)' }}>{m.change}</div>
          </div>
        ))}
      </div>

      {/* Daily Distribution */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>每日分布</h3>
        <div className="flex items-end gap-2 h-32">
          {data.dailyDistribution.map((d, i) => {
            const height = d.hours > 0 ? Math.max(8, (d.hours / maxDailyHours) * 100) : 4
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>
                  {d.hours > 0 ? `${Math.round(d.hours)}h` : ''}
                </span>
                <div
                  className="w-full rounded-t-md transition-all duration-500"
                  style={{
                    height: `${height}%`,
                    background: d.hours > 0
                      ? `linear-gradient(180deg, var(--ft-primary-light), var(--ft-primary))`
                      : 'rgba(255,255,255,0.04)',
                    minHeight: d.hours > 0 ? 4 : 4,
                  }}
                />
                <span className="text-[9px]" style={{ color: 'var(--ft-text-ter)' }}>{d.day.slice(-1)}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Type Breakdown */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>类型分布</h3>
        <div className="space-y-3">
          {data.typeBreakdown.map((t) => {
            const pct = data.totalHours > 0 ? (t.hours / data.totalHours) * 100 : 0
            return (
              <div key={t.type}>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: 'var(--ft-text-sec)' }}>{t.type}</span>
                  <span style={{ color: t.color }}>{t.hours.toFixed(1)}h ({Math.round(pct)}%)</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${pct}%`,
                      background: t.color,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Energy Optimization Tips */}
      <div className="glass p-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>优化建议</h3>
        <div className="space-y-2">
          {data.meetingHours > 15 && (
            <div className="flex items-start gap-2 text-xs">
              <span>⚠️</span>
              <span style={{ color: 'var(--ft-text-sec)' }}>会议负荷较高，建议合并或缩短部分会议，为深度工作预留更多时间</span>
            </div>
          )}
          {data.deepWorkHours < 10 && data.totalHours > 20 && (
            <div className="flex items-start gap-2 text-xs">
              <span>💡</span>
              <span style={{ color: 'var(--ft-text-sec)' }}>深度工作时间不足，尝试在能量峰值时段（上午 9-11 点）安排专注任务</span>
            </div>
          )}
          {data.breathGaps < 2 && data.meetingHours > 5 && (
            <div className="flex items-start gap-2 text-xs">
              <span>🫁</span>
              <span style={{ color: 'var(--ft-text-sec)' }}>会议间缺少缓冲，建议开启自动呼吸间隙功能</span>
            </div>
          )}
          {data.energyMatchRate >= 60 && (
            <div className="flex items-start gap-2 text-xs">
              <span>✅</span>
              <span style={{ color: 'var(--ft-text-sec)' }}>能量匹配度良好！你在高效时段安排了合适的任务</span>
            </div>
          )}
          {data.totalHours === 0 && (
            <div className="flex items-start gap-2 text-xs">
              <span>🌊</span>
              <span style={{ color: 'var(--ft-text-sec)' }}>本周暂无数据，开始添加日程后查看洞察报告</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
