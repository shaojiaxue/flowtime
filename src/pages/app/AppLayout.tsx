import { Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { useEffect } from 'react'
import CreateScheduleDialog from '@/components/CreateScheduleDialog'

const tabs = [
  { path: '/app/calendar', label: '日历', icon: '📅' },
  { path: '/app/landscape', label: '景观', icon: '🏔' },
  { path: '/app/ai', label: 'AI助手', icon: '🧠' },
  { path: '/app/insight', label: '洞察', icon: '📊' },
  { path: '/app/settings', label: '设置', icon: '⚙️' },
]

const navItems = [
  { path: '/app/calendar', label: '能量日历', icon: '📅' },
  { path: '/app/landscape', label: '时间景观', icon: '🏔' },
  { path: '/app/ai', label: 'AI助手', icon: '🧠' },
  { path: '/app/insight', label: '时间洞察', icon: '📊' },
  { path: '/app/settings', label: '设置', icon: '⚙️' },
]

export default function AppLayout() {
  const { user, isLoading, isAuthenticated } = useAuth({ redirectOnUnauthenticated: true })
  const location = useLocation()
  const navigate = useNavigate()

  // Redirect unauthenticated users
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login')
    }
  }, [isLoading, isAuthenticated, navigate])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: 'var(--ft-bg)' }}>
        <div className="text-center">
          <div className="text-3xl mb-4">🌊</div>
          <div className="text-sm" style={{ color: 'var(--ft-text-sec)' }}>加载中...</div>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="flex h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
      {/* Desktop Sidebar */}
      <aside className="desktop-nav hidden md:flex flex-col w-60 p-4" style={{
        background: '#F8FAFC',
        borderRight: '1px solid var(--ft-glass-border)',
      }}>
        {/* Logo */}
        <div className="flex items-center gap-2 px-3 py-4 mb-2">
          <span className="text-xl">🌊</span>
          <span className="text-lg font-bold" style={{
            background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontFamily: 'var(--font-display)',
          }}>FlowTime</span>
        </div>

        {/* New Schedule Button (Desktop) */}
        <div className="px-3 mb-4">
          <CreateScheduleDialog>
            <button
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:brightness-110 active:scale-95"
              style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}
            >
              <span className="text-base">+</span>
              新建日程
            </button>
          </CreateScheduleDialog>
        </div>

        {/* Nav items */}
        <nav className="flex-1 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200"
              style={{
                background: location.pathname === item.path ? 'rgba(79,110,247,0.08)' : 'transparent',
                color: location.pathname === item.path ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
              }}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* User info */}
        <div className="flex items-center gap-3 px-3 py-3 rounded-xl" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0' }}>
          {user.avatar ? (
            <img src={user.avatar} alt="" className="w-8 h-8 rounded-full" />
          ) : (
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm" style={{
              background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-accent))',
            }}>
              {user.name?.[0] || 'U'}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate">{user.name || '用户'}</div>
            <div className="text-xs truncate" style={{ color: 'var(--ft-text-ter)' }}>
              {user.email || ''}
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto pb-20 md:pb-0 relative">
        <div className="max-w-3xl mx-auto px-4 py-6">
          <Outlet />
        </div>

        {/* Mobile FAB (Floating Action Button) */}
        <div className="md:hidden fixed bottom-20 right-4 z-30">
          <CreateScheduleDialog>
            <button
              className="w-14 h-14 rounded-full text-white text-2xl flex items-center justify-center shadow-lg transition-all hover:brightness-110 active:scale-90"
              style={{
                background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))',
                boxShadow: '0 4px 20px rgba(79,110,247,0.4)',
              }}
            >
              +
            </button>
          </CreateScheduleDialog>
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <div className="tab-bar md:hidden">
        {tabs.map((tab) => (
          <button
            key={tab.path}
            className={`tab-item ${location.pathname === tab.path ? 'active' : ''}`}
            onClick={() => navigate(tab.path)}
          >
            <span className="text-lg">{tab.icon}</span>
            <span className="text-[10px]">{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
