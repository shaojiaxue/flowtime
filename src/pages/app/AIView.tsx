import { useState, useRef, useEffect, useMemo } from 'react'
import { trpc } from '@/providers/trpc'

const QUICK_PROMPTS = [
  '今天下午3点开会，讨论产品方案',
  '帮我安排30分钟深呼吸休息',
  '找2小时专注写代码',
  '明天上午10点约老李喝咖啡',
]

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
  action?: string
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
      utils.schedule.list.invalidate()
      setInput('')
    },
  })

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [historyMessages])

  // Parse history messages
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

  const handleQuickPrompt = (prompt: string) => {
    chatMutation.mutate({ message: prompt })
  }

  // Get type label
  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      deepWork: '深度工作',
      meeting: '会议',
      recovery: '休息恢复',
      social: '社交',
      exercise: '运动',
      other: '其他',
    }
    return labels[type] || type
  }

  return (
    <div className="flex flex-col h-[calc(100vh-120px)]" style={{ animation: 'fadeInUp 0.4s ease' }}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>AI 助手</h1>
          <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(54,214,181,0.15)', color: 'var(--ft-accent2)' }}>● 在线</span>
        </div>
        <p className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>用自然语言创建日程，AI 自动解析并直接添加</p>
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 flex-wrap mb-4">
        {QUICK_PROMPTS.map((prompt) => (
          <button key={prompt} onClick={() => handleQuickPrompt(prompt)} className="px-3 py-1.5 rounded-xl text-xs transition-all hover:brightness-125" style={{ background: 'var(--ft-glass)', border: '1px solid var(--ft-glass-border)', color: 'var(--ft-text-sec)' }}>
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1">
        {allMessages.length === 0 && (
          <div className="text-center py-12">
            <div className="text-3xl mb-3">🧠</div>
            <div className="text-sm mb-1">FlowTime AI</div>
            <div className="text-xs max-w-xs mx-auto" style={{ color: 'var(--ft-text-ter)' }}>
              告诉我你想安排什么<br />
              例如「今天下午4点写代码到6点」或「明天上午10点开会」
            </div>
          </div>
        )}

        {allMessages.map((msg) => (
          <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs text-white self-start" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-accent2))' }}>AI</div>
            )}
            <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${msg.role === 'assistant' ? 'rounded-tl-sm' : 'rounded-tr-sm'}`} style={{
              background: msg.role === 'assistant' ? 'rgba(79,110,247,0.1)' : 'rgba(255,255,255,0.08)',
              border: msg.role === 'assistant' ? '1px solid rgba(79,110,247,0.15)' : '1px solid rgba(255,255,255,0.08)',
            }}>
              {/* AI created a schedule — show confirmation card */}
              {msg.role === 'assistant' && msg.parsedContent?.action === 'created' && msg.parsedContent.schedule ? (
                <div>
                  <div>{msg.parsedContent.text}</div>
                  <div className="mt-3 p-3 rounded-xl space-y-2" style={{ background: 'rgba(54,214,181,0.08)', border: '1px solid rgba(54,214,181,0.2)' }}>
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--ft-accent2)' }}>
                      <span>✅</span>
                      <span>已添加到日程</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--ft-text-sec)' }}>标题</span>
                      <span style={{ color: 'var(--ft-primary-light)' }}>{msg.parsedContent.schedule.title}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--ft-text-sec)' }}>时间</span>
                      <span style={{ color: 'var(--ft-primary-light)' }}>{msg.parsedContent.schedule.time}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span style={{ color: 'var(--ft-text-sec)' }}>类型</span>
                      <span>{getTypeLabel(msg.parsedContent.schedule.type)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div>{msg.parsedContent?.text || msg.content}</div>
              )}
            </div>
          </div>
        ))}

        {chatMutation.isPending && (
          <div className="flex gap-2.5">
            <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs text-white" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-accent2))' }}>AI</div>
            <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm text-sm" style={{ background: 'rgba(79,110,247,0.1)', border: '1px solid rgba(79,110,247,0.15)' }}>
              <span className="inline-flex gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2">
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="输入自然语言创建日程..." className="ft-input flex-1" />
        <button onClick={handleSend} disabled={!input.trim() || chatMutation.isPending} className="px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-40 transition-all" style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>↑</button>
      </div>
    </div>
  )
}
