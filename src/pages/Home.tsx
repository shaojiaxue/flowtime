import { useNavigate } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { useEffect } from 'react'

export default function Home() {
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()

  useEffect(() => {
    if (!isLoading && user) {
      navigate('/app')
    }
  }, [user, isLoading, navigate])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: 'var(--ft-bg)' }}>
        <div className="text-center">
          <div className="text-3xl mb-4" style={{ animation: 'float 3s ease-in-out infinite' }}>🌊</div>
          <div className="text-sm" style={{ color: 'var(--ft-text-sec)' }}>FlowTime · 加载中...</div>
        </div>
      </div>
    )
  }

  if (user) return null

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4" style={{
        background: 'rgba(10,14,39,0.6)',
        backdropFilter: 'blur(24px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div className="flex items-center gap-2">
          <span className="text-xl">🌊</span>
          <span className="text-lg font-bold" style={{
            background: 'linear-gradient(135deg, var(--ft-primary-light), var(--ft-accent))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            fontFamily: 'var(--font-display)',
          }}>FlowTime</span>
        </div>
        <button
          onClick={() => navigate('/login')}
          className="px-4 py-2 rounded-full text-xs font-medium text-white"
          style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}
        >
          登录
        </button>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="max-w-md">
          {/* Animated logo */}
          <div className="relative w-32 h-32 mx-auto mb-8" style={{ animation: 'float 6s ease-in-out infinite' }}>
            <div className="absolute inset-0 rounded-full" style={{
              background: 'radial-gradient(circle at 40% 35%, rgba(139,163,255,0.2) 0%, rgba(79,110,247,0.05) 50%, transparent 70%)',
              boxShadow: '0 0 60px rgba(79,110,247,0.1)',
            }} />
            <div className="absolute inset-0 flex items-center justify-center text-5xl">🌊</div>
            {/* Orbiting dots */}
            {[0, 120, 240].map((angle) => (
              <div key={angle} className="absolute w-1.5 h-1.5 rounded-full"
                style={{
                  top: `calc(50% + ${Math.sin((angle * Math.PI) / 180) * 55}px - 3px)`,
                  left: `calc(50% + ${Math.cos((angle * Math.PI) / 180) * 55}px - 3px)`,
                  background: angle === 0 ? 'rgba(79,110,247,0.6)' : 'rgba(255,107,138,0.5)',
                  boxShadow: `0 0 6px ${angle === 0 ? 'rgba(79,110,247,0.4)' : 'rgba(255,107,138,0.3)'}`,
                  animation: `breathe ${2 + angle / 120}s ease-in-out infinite`,
                }}
              />
            ))}
          </div>

          <h1 className="text-3xl font-bold mb-4 leading-tight" style={{
            fontFamily: 'var(--font-display)',
            letterSpacing: '-0.5px',
          }}>
            不只是安排时间
            <br />
            <span style={{
              background: 'linear-gradient(135deg, var(--ft-primary-light) 0%, var(--ft-accent) 50%, var(--ft-accent2) 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>而是驾驭时间</span>
          </h1>

          <p className="text-sm mb-8 leading-relaxed" style={{ color: 'var(--ft-text-sec)' }}>
            FlowTime 流时 — 以能量为核心的智能日程管理。AI 理解你的精力节奏，让每一刻都安排在最合适的状态。
          </p>

          {/* Features */}
          <div className="grid grid-cols-2 gap-3 mb-8">
            {[
              { icon: '⚡', title: '能量流调度', desc: 'AI 学习你的精力曲线' },
              { icon: '🏔', title: '时间景观', desc: '日程密度地形图' },
              { icon: '🧠', title: '意图引擎', desc: '自然语言创建日程' },
              { icon: '📊', title: '时间洞察', desc: '数据驱动决策' },
            ].map((f) => (
              <div key={f.title} className="glass p-3 text-left">
                <div className="text-lg mb-1">{f.icon}</div>
                <div className="text-xs font-semibold">{f.title}</div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{f.desc}</div>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate('/login')}
            className="px-8 py-3 rounded-full text-sm font-semibold text-white transition-all hover:scale-105"
            style={{
              background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))',
              boxShadow: '0 4px 24px rgba(79,110,247,0.4)',
            }}
          >
            开始使用 →
          </button>

          <p className="text-[10px] mt-4" style={{ color: 'var(--ft-text-ter)' }}>
            免费使用 · 数据加密 · 零广告
          </p>
        </div>
      </main>
    </div>
  )
}
