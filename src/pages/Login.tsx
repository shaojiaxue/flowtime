import { useState } from 'react'
import { Link } from 'react-router'
import { trpc } from '@/providers/trpc'
import { useSetAuth } from '@/hooks/useAuth'
import { Mountain, Mail, Lock, ArrowRight, AlertCircle } from 'lucide-react'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const { setAuth } = useSetAuth()

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      if (data.token) {
        setAuth(data.token)
        window.location.href = '/app/calendar'
      }
    },
    onError: (err) => {
      setError(err.message || '登录失败，请检查邮箱和密码')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('请输入邮箱和密码'); return }
    loginMutation.mutate({ email: email.trim(), password })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--ft-bg)' }}>
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
            <Mountain className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)', color: 'var(--ft-text)' }}>FlowTime</span>
        </div>

        <div className="glass p-6">
          <h2 className="text-lg font-bold mb-1" style={{ fontFamily: 'var(--font-display)' }}>欢迎回来</h2>
          <p className="text-[11px] mb-5" style={{ color: 'var(--ft-text-ter)' }}>登录你的 FlowTime 账户</p>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-medium mb-1 block" style={{ color: 'var(--ft-text-sec)' }}>邮箱</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--ft-text-ter)' }} />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com" className="ft-input pl-10" />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-medium mb-1 block" style={{ color: 'var(--ft-text-sec)' }}>密码</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--ft-text-ter)' }} />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入密码" className="ft-input pl-10" />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-1.5 text-[11px] px-3 py-2 rounded-lg" style={{ background: '#FEF0F2', color: '#F43F5E' }}>
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />{error}
              </div>
            )}

            <button type="submit" disabled={loginMutation.isPending}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:shadow-md active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2"
              style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
              {loginMutation.isPending ? '登录中...' : (<><span>登录</span><ArrowRight className="w-4 h-4" /></>)}
            </button>
          </form>

          <div className="mt-4 text-center text-[11px]" style={{ color: 'var(--ft-text-ter)' }}>
            还没有账户？<Link to="/register" className="font-semibold transition-colors" style={{ color: '#5468FF' }}>立即注册</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
