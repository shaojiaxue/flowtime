import { useState, useRef, useEffect, useMemo } from 'react'
import { trpc } from '@/providers/trpc'
import {
  BrainCircuit, Send, Check, X,
  Dumbbell, Users, Coffee, Moon, Zap, Briefcase,
} from 'lucide-react'

const QUICK_PROMPTS = [
  '今天下午3点开会，讨论产品方案',
  '帮我安排30分钟深呼吸休息',
  '找2小时专注写代码',
  '明天上午10点约老李喝咖啡',
]

const TYPE_CFG: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  deepWork: { label: '深度工作', color: '#5468FF', bg: '#E8EAFF', icon: Zap },
  meeting: { label: '会议', color: '#F43F5E', bg: '#FEF0F2', icon: Users },
  recovery: { label: '休息', color: '#10B981', bg: '#E6F9F0', icon: Moon },
  social: { label: '社交', color: '#8B5CF6', bg: '#F3F0FE', icon: Coffee },
  exercise: { label: '运动', color: '#F59E0B', bg: '#FEF7E8', icon: Dumbbell },
  other: { label: '其他', color: '#6B7280', bg: '#F3F4F6', icon: Briefcase },
}

interface CreatedSchedule {
  title: string; type: string; energyLevel: string; hasBreathGap: string
  time: string; startTime: string; endTime: string
}

interface ParsedContent {
  text: string; action?: 'chat' | 'suggest' | 'created'; schedule?: CreatedSchedule
}

interface Message { id: number; role: 'user' | 'assistant'; content: string; parsedContent?: ParsedContent }

export default function AIView() {
  const [input, setInput] = useState('')
  const chatEndRef = useRef<HTMLDivElement>(null)
  const utils = trpc.useUtils()

  const { data: historyMessages } = trpc.ai.history.useQuery()
  const chatMutation = trpc.ai.chat.useMutation({ onSuccess: () => { utils.ai.history.invalidate(); setInput('') } })
  const confirmMutation = trpc.ai.confirm.useMutation({ onSuccess: () => { utils.ai.history.invalidate(); utils.schedule.list.invalidate() } })

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [historyMessages])

  const allMessages: Message[] = useMemo(() => (historyMessages ?? []).map((m) => {
    if (m.role === 'assistant') { try { const p = JSON.parse(m.content); return { ...m, parsedContent: p } } catch { } }
    return m as Message
  }), [historyMessages])

  const handleSend = () => { const t = input.trim(); if (!t || chatMutation.isPending) return; setInput(''); chatMutation.mutate({ message: t }) }

  return (
    <div className="flex flex-col h-[calc(100vh-120px)]" style={{ animation: 'fadeInUp 0.3s ease' }}>
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center gap-2.5 mb-1">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #5468FF, #4353D1)' }}>
            <BrainCircuit className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight" style={{ fontFamily: 'var(--font-display)' }}>AI 助手</h1>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: '#E6F9F0', color: '#059669' }}>在线</span>
        </div>
        <p className="text-[11px] ml-10" style={{ color: 'var(--ft-text-ter)' }}>用自然语言创建日程，AI 自动解析</p>
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 flex-wrap mb-5">
        {QUICK_PROMPTS.map((p) => (
          <button key={p} onClick={() => chatMutation.mutate({ message: p })}
            className="px-3 py-2 rounded-lg text-[11px] font-medium transition-all hover:shadow-sm"
            style={{ background: '#fff', border: '1px solid var(--ft-border)', color: 'var(--ft-text-sec)' }}>
            {p}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1">
        {allMessages.length === 0 && (
          <div className="text-center py-14">
            <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: '#E8EAFF' }}>
              <BrainCircuit className="w-6 h-6" style={{ color: '#5468FF' }} />
            </div>
            <div className="text-sm font-semibold mb-1">FlowTime AI</div>
            <div className="text-[11px] max-w-xs mx-auto" style={{ color: 'var(--ft-text-ter)' }}>
              告诉我你想安排什么<br />例如「今天下午4点写代码到6点」
            </div>
          </div>
        )}

        {allMessages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center self-start mt-0.5" style={{ background: '#E8EAFF' }}>
                <BrainCircuit className="w-3.5 h-3.5" style={{ color: '#5468FF' }} />
              </div>
            )}
            <div className={`max-w-[78%] text-[13px] leading-relaxed ${msg.role === 'user' ? 'px-4 py-2.5 rounded-2xl rounded-tr-sm' : ''}`}
              style={msg.role === 'user' ? { background: '#5468FF', color: '#fff' } : undefined}>
              {msg.role === 'assistant' && msg.parsedContent?.action === 'suggest' && msg.parsedContent.schedule ? (
                <div>
                  <div className="mb-1.5" style={{ color: 'var(--ft-text)' }}>{msg.parsedContent.text}</div>
                  <SuggestCard schedule={msg.parsedContent.schedule}
                    onConfirm={(s) => confirmMutation.mutate({ title: s.title, type: s.type as any, startTime: s.startTime, endTime: s.endTime, energyLevel: Number(s.energyLevel), hasBreathGap: s.hasBreathGap === 'true' })} />
                </div>
              ) : msg.role === 'assistant' && msg.parsedContent?.action === 'created' && msg.parsedContent.schedule ? (
                <div>
                  <div className="mb-1" style={{ color: 'var(--ft-text)' }}>{msg.parsedContent.text}</div>
                  <ConfirmCard schedule={msg.parsedContent.schedule} />
                </div>
              ) : msg.role === 'assistant' ? (
                <div style={{ color: 'var(--ft-text)' }}>{msg.parsedContent?.text || msg.content}</div>
              ) : (
                <div>{msg.parsedContent?.text || msg.content}</div>
              )}
            </div>
          </div>
        ))}

        {chatMutation.isPending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center" style={{ background: '#E8EAFF' }}>
              <BrainCircuit className="w-3.5 h-3.5" style={{ color: '#5468FF' }} />
            </div>
            <div className="px-4 py-2.5 rounded-2xl rounded-tl-sm" style={{ background: '#F0F1F5', border: '1px solid var(--ft-border)' }}>
              <span className="inline-flex gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-gray-300 animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input */}
      <div className="flex gap-2 p-1.5 rounded-xl" style={{ background: '#fff', border: '1.5px solid var(--ft-border)', boxShadow: 'var(--ft-shadow-sm)' }}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="输入自然语言创建日程..."
          className="flex-1 bg-transparent px-3 py-2 text-[13px] outline-none" style={{ color: 'var(--ft-text)' }} />
        <button onClick={handleSend} disabled={!input.trim() || chatMutation.isPending}
          className="px-3.5 py-2 rounded-lg transition-all disabled:opacity-30"
          style={{ background: input.trim() ? 'linear-gradient(135deg, #5468FF, #4353D1)' : '#EAEEF2' }}>
          <Send className="w-4 h-4 text-white" />
        </button>
      </div>
    </div>
  )
}

/* ─── Suggest Card ─── */
function SuggestCard({ schedule, onConfirm }: { schedule: CreatedSchedule; onConfirm: (s: CreatedSchedule) => void }) {
  const [confirmed, setConfirmed] = useState(false)
  const cfg = TYPE_CFG[schedule.type] || TYPE_CFG.other
  const Icon = cfg.icon

  if (confirmed) {
    return <div className="mt-2 p-3 rounded-xl text-center text-[11px] font-medium" style={{ background: '#E6F9F0', color: '#059669' }}>✓ 已添加到日程</div>
  }

  return (
    <div className="mt-2 rounded-xl overflow-hidden" style={{ border: `1.5px solid ${cfg.color}30`, background: cfg.bg }}>
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="flex justify-between text-[11px]">
          <span style={{ color: 'var(--ft-text-ter)' }}>标题</span>
          <span className="font-semibold flex items-center gap-1" style={{ color: cfg.color }}><Icon className="w-3 h-3" />{schedule.title}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span style={{ color: 'var(--ft-text-ter)' }}>时间</span>
          <span className="font-medium" style={{ color: 'var(--ft-text)' }}>{schedule.time}</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span style={{ color: 'var(--ft-text-ter)' }}>类型</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold" style={{ background: cfg.color + '12', color: cfg.color }}>{cfg.label}</span>
        </div>
      </div>
      <div className="flex" style={{ borderTop: `1px solid ${cfg.color}15` }}>
        <button onClick={() => { setConfirmed(true); onConfirm(schedule) }} className="flex-1 py-2 text-[11px] font-semibold transition-all" style={{ color: cfg.color }}>
          <span className="flex items-center justify-center gap-1"><Check className="w-3 h-3" />确认添加</span>
        </button>
        <div style={{ width: '1px', background: `${cfg.color}15` }} />
        <button onClick={() => setConfirmed(true)} className="flex-1 py-2 text-[11px] font-medium transition-all" style={{ color: 'var(--ft-text-ter)' }}>
          <span className="flex items-center justify-center gap-1"><X className="w-3 h-3" />取消</span>
        </button>
      </div>
    </div>
  )
}

/* ─── Confirm Card ─── */
function ConfirmCard({ schedule }: { schedule: CreatedSchedule }) {
  return (
    <div className="mt-2 p-3 rounded-xl flex items-center gap-2" style={{ background: '#E6F9F0', border: '1px solid #10B98120' }}>
      <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#059669' }} />
      <div>
        <div className="text-[11px] font-medium" style={{ color: '#059669' }}>已添加到日程</div>
        <div className="text-[10px]" style={{ color: 'var(--ft-text-ter)' }}>{schedule.title} · {schedule.time}</div>
      </div>
    </div>
  )
}
