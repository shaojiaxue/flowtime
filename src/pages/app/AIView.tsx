import { useState, useRef, useEffect, useMemo } from 'react'
import { trpc } from '@/providers/trpc'

const QUICK_PROMPTS = [
  '今天下午3点开会，讨论产品方案',
  '帮我安排30分钟深呼吸休息',
  '找2小时专注写代码',
  '明天上午10点约老李喝咖啡',
]

const TYPE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  deepWork: { label: '深度工作', color: '#4F6EF7', bg: '#DBE0FE' },
  meeting: { label: '会议', color: '#F43F5E', bg: '#FDD8DD' },
  recovery: { label: '休息恢复', color: '#10B981', bg: '#D1F7E9' },
  social: { label: '社交', color: '#8B5CF6', bg: '#EDE9FE' },
  exercise: { label: '运动', color: '#F59E0B', bg: '#FEF3C7' },
  other: { label: '其他', color: '#64748B', bg: '#F1F5F9' },
}

interface CreatedSchedule {
  title: string
  type: string
  energyLevel: string
  hasBreathGap: string
  time: string
  startTime: string
  endTime: string
}

interface ParsedContent {
  text: string
  action?: 'chat' | 'suggest' | 'created'
  schedule?: CreatedSchedule
}

interface Message {
  id: number
  role: 'user' | 'assistant'
  content: string
  parsedContent?: ParsedContent
}

export default function AIView() {
  const [input, setInput] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)
  const utils = trpc.useUtils()

  const { data: historyMessages } = trpc.ai.history.useQuery()

  const chatMutation = trpc.ai.chat.useMutation({
    onSuccess: () => {
      utils.ai.history.invalidate()
      setInput('')
    },
  })

  const confirmMutation = trpc.ai.confirm.useMutation({
    onSuccess: () => {
      utils.ai.history.invalidate()
      utils.schedule.list.invalidate()
    },
  })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [historyMessages])

  const allMessages: Message[] = useMemo(() => {
    return (historyMessages ?? []).map((m) => {
      if (m.role === 'assistant') {
        try {
          const parsed = JSON.parse(m.content)
          return { ...m, parsedContent: parsed }
        } catch {
          return m as Message
        }
      }
      return m as Message
    })
  }, [historyMessages])

  const handleSend = () => {
    const text = input.trim()
    if (!text || chatMutation.isPending) return
    setInput('')
    chatMutation.mutate({ message: text })
  }

  return (
    <div className="flex flex-col h-[calc(100vh-120px)]" style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm text-white" style={{ background: 'linear-gradient(135deg, #4F6EF7, #3B50D7)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>AI 助手</h1>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: '#D1F7E9', color: '#059669' }}>
            在线
          </span>
        </div>
        <p className="text-xs ml-10" style={{ color: 'var(--ft-text-ter)' }}>用自然语言创建日程，AI 自动解析并直接添加</p>
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 flex-wrap mb-5">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => chatMutation.mutate({ message: prompt })}
            className="px-3 py-2 rounded-lg text-xs font-medium transition-all hover:shadow-sm"
            style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', color: 'var(--ft-text-sec)' }}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1">
        {allMessages.length === 0 && (
          <div className="text-center py-16">
            <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: '#DBE0FE' }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#4F6EF7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            </div>
            <div className="text-sm font-semibold mb-1">FlowTime AI</div>
            <div className="text-xs max-w-xs mx-auto" style={{ color: 'var(--ft-text-ter)' }}>
              告诉我你想安排什么<br />
              例如「今天下午4点写代码到6点」
            </div>
          </div>
        )}

        {allMessages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {/* AI avatar */}
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center self-start" style={{ background: '#DBE0FE' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4F6EF7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
              </div>
            )}

            {/* Bubble */}
            <div className={`max-w-[78%] text-sm leading-relaxed ${msg.role === 'user' ? 'px-4 py-2.5 rounded-2xl rounded-tr-sm' : ''}`}
              style={msg.role === 'user'
                ? { background: '#4F6EF7', color: '#FFFFFF' }
                : undefined
              }>

              {/* AI suggestion — needs user confirmation */}
              {msg.role === 'assistant' && msg.parsedContent?.action === 'suggest' && msg.parsedContent.schedule ? (
                <div>
                  <div className="mb-2">{msg.parsedContent.text}</div>
                  <SuggestCard
                    schedule={msg.parsedContent.schedule}
                    onConfirm={(s) => {
                      confirmMutation.mutate({
                        title: s.title,
                        type: s.type as 'deepWork' | 'meeting' | 'recovery' | 'social' | 'exercise' | 'other',
                        startTime: s.startTime,
                        endTime: s.endTime,
                        energyLevel: Number(s.energyLevel),
                        hasBreathGap: s.hasBreathGap === 'true',
                      })
                    }}
                    isPending={confirmMutation.isPending}
                  />
                </div>
              ) : msg.role === 'assistant' && msg.parsedContent?.action === 'created' && msg.parsedContent.schedule ? (
                <div>
                  <div className="mb-1">{msg.parsedContent.text}</div>
                  <ScheduleCard schedule={msg.parsedContent.schedule} />
                </div>
              ) : msg.role === 'assistant' ? (
                <div style={{ color: 'var(--ft-text)' }}>{msg.parsedContent?.text || msg.content}</div>
              ) : (
                <div>{msg.parsedContent?.text || msg.content}</div>
              )}
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {chatMutation.isPending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: '#DBE0FE' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4F6EF7" strokeWidth="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
            </div>
            <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <span className="inline-flex gap-1.5">
                <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 p-1.5 rounded-xl" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="输入自然语言创建日程..."
          className="flex-1 bg-transparent px-3 py-2 text-sm outline-none"
          style={{ color: 'var(--ft-text)' }}
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || chatMutation.isPending}
          className="px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-30 transition-all"
          style={{ background: input.trim() ? 'linear-gradient(135deg, #4F6EF7, #3B50D7)' : '#CBD5E1' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </button>
      </div>
    </div>
  )
}

function SuggestCard({
  schedule,
  onConfirm,
  isPending,
}: {
  schedule: CreatedSchedule
  onConfirm: (s: CreatedSchedule) => void
  isPending: boolean
}) {
  const [confirmed, setConfirmed] = useState(false)
  const cfg = TYPE_CONFIG[schedule.type] || TYPE_CONFIG.other

  const handleConfirm = () => {
    setConfirmed(true)
    onConfirm(schedule)
  }

  if (confirmed) {
    return (
      <div className="mt-2 p-3 rounded-xl text-center text-xs" style={{ background: '#D1F7E9', color: '#059669' }}>
        <span className="font-medium">✓ 已添加到日程</span>
      </div>
    )
  }

  return (
    <div className="mt-2 rounded-xl overflow-hidden" style={{ border: `1.5px solid ${cfg.color}`, background: cfg.bg }}>
      {/* Schedule info */}
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>标题</span>
          <span className="font-medium" style={{ color: cfg.color }}>{schedule.title}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>时间</span>
          <span className="font-medium" style={{ color: 'var(--ft-text)' }}>{schedule.time}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>类型</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium" style={{ background: cfg.bg, color: cfg.color }}>
            {cfg.label}
          </span>
        </div>
      </div>
      {/* Actions */}
      <div className="flex gap-0" style={{ borderTop: `1px solid ${cfg.color}20` }}>
        <button
          onClick={handleConfirm}
          disabled={isPending}
          className="flex-1 py-2.5 text-xs font-semibold transition-all disabled:opacity-50"
          style={{ color: cfg.color, background: 'transparent' }}
        >
          {isPending ? '添加中...' : '✓ 确认添加'}
        </button>
        <div style={{ width: '1px', background: `${cfg.color}20` }} />
        <button
          onClick={() => setConfirmed(true)}
          className="flex-1 py-2.5 text-xs font-medium transition-all"
          style={{ color: 'var(--ft-text-ter)', background: 'transparent' }}
        >
          取消
        </button>
      </div>
    </div>
  )
}

function ScheduleCard({ schedule }: { schedule: CreatedSchedule }) {
  const cfg = TYPE_CONFIG[schedule.type] || TYPE_CONFIG.other
  return (
    <div className="mt-3 rounded-xl overflow-hidden" style={{ border: `1px solid ${cfg.bg}`, background: cfg.bg }}>
      {/* Header */}
      <div className="px-3 py-2 flex items-center gap-2" style={{ background: cfg.color }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        <span className="text-xs font-semibold text-white">已添加到日程</span>
      </div>
      {/* Body */}
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>标题</span>
          <span className="font-medium" style={{ color: cfg.color }}>{schedule.title}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>时间</span>
          <span className="font-medium" style={{ color: 'var(--ft-text)' }}>{schedule.time}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span style={{ color: 'var(--ft-text-ter)' }}>类型</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-medium" style={{ background: cfg.bg, color: cfg.color }}>
            {cfg.label}
          </span>
        </div>
      </div>
    </div>
  )
}
