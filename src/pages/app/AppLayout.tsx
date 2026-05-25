import { Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { useEffect } from 'react'
import CreateScheduleDialog from '@/components/CreateScheduleDialog'
import {
  CalendarDays, Mountain, BrainCircuit, BarChart3, Settings,
  Plus, LogOut,
} from 'lucide-react'

const navItems = [
  { path: '/app/calendar', label: '能量日历', icon: CalendarDays },
  { path: '/app/landscape', label: '时间景观', icon: Mountain },
  { path: '/app/ai', label: 'AI 助手', icon: BrainCircuit },
  { path: '/app/insight', label: '时间洞察', icon: BarChart3 },
  { path: '/app/settings', label: '设置', icon: Settings },
]

const mobileTabs = [
  { path: '/app/calendar', label: '日历', icon: CalendarDays },
  { path: '/app/landscape', label: '景观', icon: Mountain },
  { path: '/app/ai', label: 'AI', icon: BrainCircuit },
  { path: '/app/insight', label: '洞察', icon: BarChart3 },
  { path: '/app/settings', label: '设置', icon: Settings },
]

export default function AppLayout() {
  const { user, isLoading, isAuthenticated, logout } = useAuth({ redirectOnUnauthenticated: true })
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && !isAuthenticated) navigate('/login')
  }, [isLoading, isAuthenticated, navigate])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: 'var(--ft-bg)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>
            <Mountain className="w-4 h-4 text-white" />
          </div>
          <span className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>加载中...</span>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="flex h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
      {/* Desktop Sidebar */}
      <aside className="desktop-nav hidden md:flex flex-col w-56 py-5 px-3">
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-3 mb-6">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
            <Mountain className="w-4 h-4 text-white" />
          </div>
          <span className="text-base font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)', color: 'var(--ft-text)' }}>FlowTime</span>
        </div>

        {/* New Schedule Button */}
        <div className="px-3 mb-4">
          <CreateScheduleDialog>
            <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-white transition-all hover:shadow-md active:scale-[0.98]"
              style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
              <Plus className="w-3.5 h-3.5" />
              新建日程
            </button>
          </CreateScheduleDialog>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-0.5">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path
            const Icon = item.icon
            return (
              <button key={item.path} onClick={() => navigate(item.path)}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200"
                style={{
                  background: isActive ? 'rgba(84,104,255,0.08)' : 'transparent',
                  color: isActive ? 'var(--ft-primary)' : 'var(--ft-text-sec)',
                }}>
                <Icon className="w-4 h-4" strokeWidth={isActive ? 2.5 : 1.5} />
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* User */}
        <div className="mt-auto px-3 pt-3" style={{ borderTop: '1px solid var(--ft-border)' }}>
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white"
              style={{ background: 'linear-gradient(135deg, #5468FF, #8B5CF6)' }}>
              {(user.name || 'U')[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{user.name || '用户'}</div>
              <div className="text-[10px] truncate" style={{ color: 'var(--ft-text-ter)' }}>{user.email || ''}</div>
            </div>
          </div>
          <button onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-medium transition-all hover:bg-red-50"
            style={{ color: 'var(--ft-text-ter)' }}>
            <LogOut className="w-3.5 h-3.5" />
            退出登录
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0 relative">
        <div className="max-w-3xl mx-auto px-4 md:px-6 py-5">
          <Outlet />
        </div>

        {/* Mobile FAB */}
        <div className="md:hidden fixed bottom-20 right-4 z-30">
          <CreateScheduleDialog>
            <button className="w-12 h-12 rounded-full text-white flex items-center justify-center shadow-lg transition-all hover:shadow-xl active:scale-90"
              style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
              <Plus className="w-5 h-5" />
            </button>
          </CreateScheduleDialog>
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <div className="tab-bar md:hidden">
        {mobileTabs.map((tab) => {
          const isActive = location.pathname === tab.path
          const Icon = tab.icon
          return (
            <button key={tab.path} className={`tab-item ${isActive ? 'active' : ''}`} onClick={() => navigate(tab.path)}>
              <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.5 : 1.5} />
              <span className="text-[9px] font-medium">{tab.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
