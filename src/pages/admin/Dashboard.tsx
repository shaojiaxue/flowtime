import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAdmin } from '@/hooks/useAdmin'
import { useAuth } from '@/hooks/useAuth'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell,
} from 'recharts'

const COLORS = ['#4F6EF7', '#FF6B8A', '#36D6B5', '#A78BFA', '#FFB347', '#6B7280', '#22D3EE', '#F472B6']

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const {
    isAdmin, isLoading, redirectIfNotAdmin,
    summary, pvUvTrend, featureDistribution, topPages, userList, totalUsers,
  } = useAdmin()
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'pages'>('overview')

  useEffect(() => {
    redirectIfNotAdmin()
  }, [redirectIfNotAdmin])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
        <div className="text-center">
          <div className="text-3xl mb-4">📊</div>
          <div className="text-sm" style={{ color: 'var(--ft-text-sec)' }}>加载数据中...</div>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
        <div className="text-center">
          <div className="text-3xl mb-4">🚫</div>
          <div className="text-lg mb-2">权限不足</div>
          <div className="text-sm mb-4" style={{ color: 'var(--ft-text-sec)' }}>需要管理员权限才能访问此页面</div>
          <button onClick={() => navigate('/app')} className="px-4 py-2 rounded-xl text-sm font-medium text-white"
            style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>
            返回应用
          </button>
        </div>
      </div>
    )
  }

  // Build chart data from pv/uv trend
  const chartData = (pvUvTrend?.pv ?? []).map((pv) => {
    const uv = pvUvTrend?.uv.find((u) => u.date === pv.date)
    return {
      date: pv.date.slice(5), // "05-26"
      PV: pv.value,
      UV: uv?.value ?? 0,
    }
  })

  const featureData = (featureDistribution ?? []).map((f) => ({
    name: f.feature.replace(/_/g, ' '),
    value: f.count,
  }))

  const statCards = [
    { label: '总用户', value: summary?.totalUsers ?? 0, today: summary?.newUsersToday ?? 0, icon: '👥', color: '#4F6EF7' },
    { label: '总日程', value: summary?.totalSchedules ?? 0, today: summary?.schedulesToday ?? 0, icon: '📅', color: '#36D6B5' },
    { label: 'AI 对话', value: summary?.totalAIChats ?? 0, today: summary?.aiChatsToday ?? 0, icon: '🧠', color: '#A78BFA' },
    { label: '管理员', value: summary?.adminCount ?? 0, today: 0, icon: '🔐', color: '#FFB347' },
  ]

  return (
    <div className="min-h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
      {/* Header */}
      <header className="border-b px-6 py-4 flex items-center justify-between" style={{ borderColor: 'var(--ft-glass-border)', background: 'rgba(255,255,255,0.02)' }}>
        <div className="flex items-center gap-3">
          <span className="text-2xl">📊</span>
          <div>
            <h1 className="text-lg font-bold" style={{ fontFamily: 'var(--font-display)' }}>FlowTime 后台</h1>
            <p className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>管理员: {userList.find((u) => u.role === 'admin')?.name || 'admin'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/app/calendar')} className="px-3 py-1.5 rounded-lg text-xs" style={{ background: 'var(--ft-glass)', color: 'var(--ft-text-sec)', border: '1px solid var(--ft-glass-border)' }}>
            返回应用
          </button>
          <button onClick={logout} className="px-3 py-1.5 rounded-lg text-xs" style={{ background: 'rgba(255,107,138,0.15)', color: 'var(--ft-accent)', border: '1px solid rgba(255,107,138,0.2)' }}>
            退出
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Tab Nav */}
        <div className="flex gap-2 mb-6">
          {[
            { key: 'overview' as const, label: '数据概览', icon: '📈' },
            { key: 'users' as const, label: '用户管理', icon: '👥' },
            { key: 'pages' as const, label: '页面分析', icon: '📄' },
          ].map((t) => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className="px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={{
                background: activeTab === t.key ? 'rgba(79,110,247,0.2)' : 'transparent',
                color: activeTab === t.key ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
                border: activeTab === t.key ? '1px solid rgba(79,110,247,0.3)' : '1px solid transparent',
              }}>
              <span className="mr-1">{t.icon}</span>{t.label}
            </button>
          ))}
        </div>

        {/* ─── OVERVIEW TAB ─── */}
        {activeTab === 'overview' && (
          <>
            {/* Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {statCards.map((s) => (
                <div key={s.label} className="glass p-4 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <span>{s.icon}</span>
                    <span className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>{s.label}</span>
                  </div>
                  <div className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)', color: s.color }}>
                    {s.value}
                  </div>
                  {s.today > 0 && (
                    <div className="text-[10px] mt-1" style={{ color: 'var(--ft-accent2)' }}>今日 +{s.today}</div>
                  )}
                </div>
              ))}
            </div>

            {/* PV/UV Trend Chart */}
            <div className="glass p-4 rounded-xl mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold" style={{ color: 'var(--ft-text-sec)' }}>PV / UV 趋势（近7天）</h3>
                <div className="flex gap-4 text-xs">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#4F6EF7' }} />PV</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ background: '#FF6B8A' }} />UV</span>
                </div>
              </div>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={{ stroke: 'rgba(255,255,255,0.08)' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={{ stroke: 'rgba(255,255,255,0.08)' }} />
                    <Tooltip
                      contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }}
                      itemStyle={{ fontSize: 12 }}
                    />
                    <Line type="monotone" dataKey="PV" stroke="#4F6EF7" strokeWidth={2} dot={{ r: 3, fill: '#4F6EF7' }} />
                    <Line type="monotone" dataKey="UV" stroke="#FF6B8A" strokeWidth={2} dot={{ r: 3, fill: '#FF6B8A' }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center py-12 text-sm" style={{ color: 'var(--ft-text-ter)' }}>暂无数据</div>
              )}
            </div>

            {/* Feature Distribution */}
            <div className="glass p-4 rounded-xl mb-6">
              <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--ft-text-sec)' }}>核心功能使用分布（近7天）</h3>
              {featureData.length > 0 ? (
                <div className="flex flex-col md:flex-row items-center gap-6">
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie data={featureData} cx="50%" cy="50%" outerRadius={80} dataKey="value" nameKey="name"
                        label={({ name, value }: { name: string; value: number }) => `${name}: ${value}`}>
                        {featureData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap gap-3 md:flex-col md:min-w-[160px]">
                    {featureData.map((f, i) => (
                      <div key={f.name} className="flex items-center gap-2 text-xs">
                        <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                        <span style={{ color: 'var(--ft-text-sec)' }}>{f.name}</span>
                        <span className="font-medium" style={{ color: 'var(--ft-text)' }}>{f.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-sm" style={{ color: 'var(--ft-text-ter)' }}>暂无数据</div>
              )}
            </div>

            {/* Quick stats row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Feature bar chart */}
              <div className="glass p-4 rounded-xl">
                <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--ft-text-sec)' }}>功能使用排行</h3>
                {featureData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={featureData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis type="number" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={{ stroke: 'rgba(255,255,255,0.08)' }} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: '#9CA3AF' }} width={100} axisLine={{ stroke: 'rgba(255,255,255,0.08)' }} />
                      <Tooltip contentStyle={{ background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 12 }} />
                      <Bar dataKey="value" fill="#4F6EF7" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="text-center py-8 text-sm" style={{ color: 'var(--ft-text-ter)' }}>暂无数据</div>
                )}
              </div>

              {/* Top pages */}
              <div className="glass p-4 rounded-xl">
                <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--ft-text-sec)' }}>热门页面（近7天）</h3>
                {topPages && topPages.length > 0 ? (
                  <div className="space-y-2">
                    {topPages.slice(0, 8).map((p) => (
                      <div key={p.path} className="flex items-center justify-between py-1.5">
                        <span className="text-xs truncate max-w-[200px]" style={{ color: 'var(--ft-text-sec)' }} title={p.path}>{p.path}</span>
                        <div className="flex gap-3 text-[10px]">
                          <span style={{ color: 'var(--ft-primary-light)' }}>{p.views} 次</span>
                          <span style={{ color: 'var(--ft-text-ter)' }}>{p.visitors} 人</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-sm" style={{ color: 'var(--ft-text-ter)' }}>暂无数据</div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ─── USERS TAB ─── */}
        {activeTab === 'users' && (
          <div className="glass p-4 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--ft-text-sec)' }}>用户列表</h3>
              <span className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>共 {totalUsers} 人</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--ft-glass-border)' }}>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: 'var(--ft-text-ter)' }}>ID</th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: 'var(--ft-text-ter)' }}>邮箱</th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: 'var(--ft-text-ter)' }}>昵称</th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: 'var(--ft-text-ter)' }}>角色</th>
                    <th className="text-left py-2 px-2 font-medium" style={{ color: 'var(--ft-text-ter)' }}>注册时间</th>
                  </tr>
                </thead>
                <tbody>
                  {userList.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-white/5" style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                      <td className="py-2.5 px-2" style={{ color: 'var(--ft-text-ter)' }}>#{u.id}</td>
                      <td className="py-2.5 px-2 font-medium">{u.email}</td>
                      <td className="py-2.5 px-2" style={{ color: 'var(--ft-text-sec)' }}>{u.name || '—'}</td>
                      <td className="py-2.5 px-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium"
                          style={{
                            background: u.role === 'admin' ? 'rgba(255,179,71,0.15)' : 'rgba(79,110,247,0.1)',
                            color: u.role === 'admin' ? '#FFB347' : 'var(--ft-primary-light)',
                          }}>
                          {u.role === 'admin' ? '管理员' : '用户'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2" style={{ color: 'var(--ft-text-ter)' }}>
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('zh-CN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ─── PAGES TAB ─── */}
        {activeTab === 'pages' && (
          <div className="glass p-4 rounded-xl">
            <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--ft-text-sec)' }}>页面访问详情（近7天）</h3>
            {topPages && topPages.length > 0 ? (
              <div className="space-y-3">
                {topPages.map((p, i) => {
                  const maxViews = topPages[0].views
                  const pct = (p.views / maxViews) * 100
                  return (
                    <div key={p.path} className="flex items-center gap-3">
                      <span className="text-xs w-6 text-right" style={{ color: 'var(--ft-text-ter)' }}>#{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium truncate" title={p.path}>{p.path}</span>
                          <div className="flex gap-3 text-[10px]">
                            <span style={{ color: 'var(--ft-primary-light)' }}>{p.views} PV</span>
                            <span style={{ color: 'var(--ft-accent2)' }}>{p.visitors} UV</span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-12 text-sm" style={{ color: 'var(--ft-text-ter)' }}>暂无数据</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
