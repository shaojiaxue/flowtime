import { Link } from 'react-router'
import {
  Mountain, CalendarDays, BrainCircuit, BarChart3, Zap,
  ArrowRight, Clock, Shield, Sparkles,
} from 'lucide-react'

const FEATURES = [
  {
    icon: CalendarDays,
    title: '能量日历',
    desc: '智能时间调度，找到你的黄金工作时段',
    color: '#5468FF',
    bg: '#E8EAFF',
  },
  {
    icon: Mountain,
    title: '时间景观',
    desc: '把一天变成风景画，日程密度化作连绵山峦',
    color: '#10B981',
    bg: '#E6F9F0',
  },
  {
    icon: BrainCircuit,
    title: 'AI 助手',
    desc: '自然语言一句话，自动创建精准日程',
    color: '#8B5CF6',
    bg: '#F3F0FE',
  },
  {
    icon: BarChart3,
    title: '时间洞察',
    desc: '数据驱动，持续优化你的时间分配',
    color: '#F59E0B',
    bg: '#FEF7E8',
  },
]

export default function Home() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--ft-bg)', color: 'var(--ft-text)' }}>
      {/* Hero */}
      <div className="relative overflow-hidden">
        {/* Subtle gradient background */}
        <div className="absolute inset-0 opacity-30" style={{
          background: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(84,104,255,0.08) 0%, transparent 60%)',
        }} />

        {/* Floating particles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="absolute rounded-full opacity-20"
              style={{
                width: 4 + i * 3,
                height: 4 + i * 3,
                background: i % 2 === 0 ? '#5468FF' : '#8B5CF6',
                left: `${15 + i * 14}%`,
                top: `${20 + (i % 3) * 20}%`,
                animation: `float ${4 + i}s ease-in-out infinite`,
                animationDelay: `${i * 0.7}s`,
              }}
            />
          ))}
        </div>

        <div className="relative max-w-3xl mx-auto px-6 pt-16 pb-20 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full mb-6" style={{
            background: '#E8EAFF',
            border: '1px solid rgba(84,104,255,0.15)',
          }}>
            <Sparkles className="w-3 h-3" style={{ color: '#5468FF' }} />
            <span className="text-[11px] font-semibold" style={{ color: '#5468FF' }}>智能时间管理助手</span>
          </div>

          {/* Brand */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{
              background: 'linear-gradient(135deg, #5468FF, #4353D1)',
              boxShadow: '0 4px 16px rgba(84,104,255,0.3)',
            }}>
              <Mountain className="w-6 h-6 text-white" />
            </div>
            <span className="text-3xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>FlowTime</span>
          </div>

          {/* Tagline */}
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 leading-tight" style={{ fontFamily: 'var(--font-display)' }}>
            让时间<br className="md:hidden" />流动起来
          </h1>
          <p className="text-base md:text-lg max-w-md mx-auto mb-8" style={{ color: 'var(--ft-text-sec)', lineHeight: 1.7 }}>
            FlowTime 是你的智能时间伙伴。<br />
            用自然语言安排日程，让 AI 帮你找到最佳时间节奏。
          </p>

          {/* CTA Buttons */}
          <div className="flex items-center justify-center gap-3">
            <Link to="/app"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white transition-all hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
              style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)', boxShadow: '0 4px 16px rgba(84,104,255,0.3)' }}>
              立即体验
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all hover:shadow-sm"
              style={{ background: '#fff', border: '1.5px solid var(--ft-border)', color: 'var(--ft-text)' }}>
              登录账户
            </Link>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-3xl mx-auto px-6 pb-20">
        <div className="text-center mb-8">
          <h2 className="text-lg font-bold mb-1" style={{ fontFamily: 'var(--font-display)' }}>核心功能</h2>
          <p className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>简洁而强大，让时间管理 effortless</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {FEATURES.map((f) => {
            const Icon = f.icon
            return (
              <div key={f.title}
                className="p-4 rounded-xl transition-all hover:shadow-md hover:-translate-y-0.5"
                style={{ background: '#fff', border: '1px solid var(--ft-border)' }}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: f.bg }}>
                  <Icon className="w-4.5 h-4.5" style={{ color: f.color }} />
                </div>
                <h3 className="text-sm font-semibold mb-1">{f.title}</h3>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ft-text-ter)' }}>{f.desc}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="max-w-3xl mx-auto px-6 pb-16">
        <div className="rounded-2xl p-8 text-center relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: 'radial-gradient(circle at 20% 80%, #fff 1px, transparent 1px), radial-gradient(circle at 80% 20%, #fff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }} />
          <div className="relative">
            <h2 className="text-xl font-bold text-white mb-2" style={{ fontFamily: 'var(--font-display)' }}>开始你的 FlowTime 之旅</h2>
            <p className="text-sm text-white/70 mb-5">注册免费账户，立即体验 AI 智能时间管理</p>
            <Link to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98]"
              style={{ background: '#fff', color: '#5468FF' }}>
              免费注册
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center gap-4 mt-8 text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>
          <span className="flex items-center gap-1"><Shield className="w-3 h-3" />数据安全</span>
          <span className="flex items-center gap-1"><Zap className="w-3 h-3" />AI 驱动</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />实时同步</span>
        </div>
      </div>
    </div>
  )
}
