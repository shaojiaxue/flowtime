import { useAuth } from '@/hooks/useAuth'
import { trpc } from '@/providers/trpc'

export default function SettingsView() {
  const { user, logout } = useAuth()
  const utils = trpc.useUtils()

  const { data: profile } = trpc.energy.get.useQuery()
  const updateProfile = trpc.energy.update.useMutation({
    onSuccess: () => utils.energy.get.invalidate(),
  })

  const clearChat = trpc.ai.clear.useMutation({
    onSuccess: () => utils.ai.history.invalidate(),
  })

  const chronotypeLabels: Record<string, string> = {
    morning: '晨型人 🌅',
    evening: '夜型人 🌙',
    neutral: '中间型 ⚖️',
  }

  return (
    <div style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>设置</h1>
      </div>

      {/* Profile */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>个人资料</h3>
        <div className="flex items-center gap-3 mb-3">
          {user?.avatar ? (
            <img src={user.avatar} alt="" className="w-12 h-12 rounded-full" />
          ) : (
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg" style={{
              background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-accent))',
            }}>
              {user?.name?.[0] || 'U'}
            </div>
          )}
          <div>
            <div className="text-sm font-semibold">{user?.name || '用户'}</div>
            <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>{user?.email || ''}</div>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full py-2 rounded-xl text-xs font-medium transition-all"
          style={{
            background: 'rgba(255,107,138,0.1)',
            color: 'var(--ft-accent)',
            border: '1px solid rgba(255,107,138,0.2)',
          }}
        >
          退出登录
        </button>
      </div>

      {/* Energy Profile */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>能量节律</h3>
        <div className="mb-3">
          <div className="text-xs mb-2" style={{ color: 'var(--ft-text-ter)' }}>昼夜节律类型</div>
          <div className="flex gap-2">
            {(['morning', 'neutral', 'evening'] as const).map((type) => (
              <button
                key={type}
                onClick={() => updateProfile.mutate({ chronotype: type })}
                className="flex-1 py-2 rounded-xl text-xs font-medium transition-all"
                style={{
                  background: profile?.chronotype === type ? 'rgba(79,110,247,0.2)' : 'var(--ft-glass)',
                  color: profile?.chronotype === type ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
                  border: profile?.chronotype === type ? '1px solid rgba(79,110,247,0.3)' : '1px solid var(--ft-glass-border)',
                }}
              >
                {chronotypeLabels[type]}
              </button>
            ))}
          </div>
        </div>
        <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>
          {profile?.autoDetected ? 'AI 自动检测' : '手动设置'} · 上次更新: {profile?.updatedAt ? new Date(profile.updatedAt).toLocaleDateString() : '—'}
        </div>
      </div>

      {/* Privacy */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>隐私与安全</h3>
        <div className="space-y-3">
          {[
            { icon: '🔒', title: '端到端加密', desc: '所有日程数据已加密' },
            { icon: '📱', title: '本地优先', desc: '能量模型在设备端运算' },
            { icon: '🛡', title: '零广告承诺', desc: '你的数据不会用于广告' },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="text-lg">{item.icon}</span>
              <div>
                <div className="text-xs font-medium">{item.title}</div>
                <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Data Management */}
      <div className="glass p-4 mb-4">
        <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--ft-text-sec)' }}>数据管理</h3>
        <button
          onClick={() => {
            if (confirm('确定要清空所有 AI 对话历史吗？')) {
              clearChat.mutate()
            }
          }}
          className="w-full py-2 rounded-xl text-xs font-medium transition-all"
          style={{
            background: 'var(--ft-glass)',
            color: 'var(--ft-text-sec)',
            border: '1px solid var(--ft-glass-border)',
          }}
        >
          清空 AI 对话历史
        </button>
      </div>

      {/* About */}
      <div className="text-center py-4">
        <div className="text-lg font-bold mb-1" style={{
          background: 'linear-gradient(135deg, var(--ft-primary-light), var(--ft-accent))',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          fontFamily: 'var(--font-display)',
        }}>FlowTime 流时</div>
        <div className="text-xs" style={{ color: 'var(--ft-text-ter)' }}>v1.0 · 不只是安排时间，而是驾驭时间</div>
      </div>
    </div>
  )
}
