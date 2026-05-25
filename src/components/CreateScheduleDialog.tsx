import { useState } from 'react'
import { trpc } from '@/providers/trpc'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'

const SCHEDULE_TYPES = [
  { value: 'deepWork', label: '深度工作', emoji: '⚡' },
  { value: 'meeting', label: '会议', emoji: '👥' },
  { value: 'recovery', label: '休息恢复', emoji: '😌' },
  { value: 'social', label: '社交', emoji: '☕' },
  { value: 'exercise', label: '运动', emoji: '🏃' },
  { value: 'other', label: '其他', emoji: '📝' },
] as const

/** Format a Date to Beijing datetime-local string: YYYY-MM-DDTHH:mm */
function toBeijingDatetimeLocal(d: Date): string {
  const beijing = new Date(d.getTime() + 8 * 60 * 60 * 1000)
  return beijing.toISOString().slice(0, 16) // YYYY-MM-DDTHH:mm
}

/** Parse a Beijing datetime-local string to UTC Date */
function fromBeijingDatetimeLocal(str: string): Date {
  // str is Beijing time like "2026-05-26T09:00"
  // Append +08:00 to parse as Beijing timezone → returns UTC Date directly
  return new Date(str + ':00+08:00')
}

export default function CreateScheduleDialog({ children }: { children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const utils = trpc.useUtils()

  // Default: start = next hour (Beijing), end = start + 1h
  const now = new Date()
  const nextHour = new Date(now)
  nextHour.setMinutes(0, 0, 0)
  nextHour.setHours(nextHour.getHours() + 1)

  const [title, setTitle] = useState('')
  const [type, setType] = useState<string>('other')
  const [startStr, setStartStr] = useState(toBeijingDatetimeLocal(nextHour))
  const [endStr, setEndStr] = useState(toBeijingDatetimeLocal(new Date(nextHour.getTime() + 60 * 60 * 1000)))
  const [energyLevel, setEnergyLevel] = useState([5])
  const [hasBreathGap, setHasBreathGap] = useState(false)
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  const createSchedule = trpc.schedule.create.useMutation({
    onSuccess: () => {
      utils.schedule.list.invalidate()
      utils.insight.invalidate?.()
      resetForm()
      setOpen(false)
    },
    onError: (err) => {
      setError(err.message || '创建失败')
    },
  })

  function resetForm() {
    const nh = new Date()
    nh.setMinutes(0, 0, 0)
    nh.setHours(nh.getHours() + 1)
    setTitle('')
    setType('other')
    setStartStr(toBeijingDatetimeLocal(nh))
    setEndStr(toBeijingDatetimeLocal(new Date(nh.getTime() + 60 * 60 * 1000)))
    setEnergyLevel([5])
    setHasBreathGap(false)
    setLocation('')
    setDescription('')
    setError('')
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('请输入日程标题')
      return
    }

    const startTime = fromBeijingDatetimeLocal(startStr)
    const endTime = fromBeijingDatetimeLocal(endStr)

    if (endTime <= startTime) {
      setError('结束时间必须晚于开始时间')
      return
    }

    createSchedule.mutate({
      title: title.trim(),
      type: type as 'deepWork' | 'meeting' | 'recovery' | 'social' | 'exercise' | 'other',
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      energyLevel: energyLevel[0],
      hasBreathGap,
      location: location.trim() || undefined,
      description: description.trim() || undefined,
    })
  }

  // Auto-adjust end time when start changes (keep same duration)
  function handleStartChange(newStartStr: string) {
    const oldStart = fromBeijingDatetimeLocal(startStr)
    const oldEnd = fromBeijingDatetimeLocal(endStr)
    const duration = oldEnd.getTime() - oldStart.getTime()

    const newStart = fromBeijingDatetimeLocal(newStartStr)
    const newEnd = new Date(newStart.getTime() + duration)

    setStartStr(newStartStr)
    setEndStr(toBeijingDatetimeLocal(newEnd))
  }

  const energyLabel = ['极低', '低', '较低', '中等偏低', '中等', '中等偏高', '较高', '高', '很高', '极高']

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <button
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:brightness-110 active:scale-95"
            style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}
          >
            <span className="text-base">+</span>
            <span>新建日程</span>
          </button>
        )}
      </DialogTrigger>

      <DialogContent
        className="sm:max-w-md border-0"
        style={{
          background: 'linear-gradient(160deg, #1a1a2e 0%, #16213e 100%)',
          border: '1px solid rgba(255,255,255,0.08)',
          color: 'var(--ft-text)',
        }}
      >
        <DialogHeader>
          <DialogTitle className="text-lg" style={{ fontFamily: 'var(--font-display)' }}>
            新建日程
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Title */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
              标题 *
            </Label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="输入日程标题..."
              className="ft-input w-full"
              autoFocus
            />
          </div>

          {/* Type */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
              类型
            </Label>
            <div className="flex gap-1.5 flex-wrap">
              {SCHEDULE_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setType(t.value)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={{
                    background: type === t.value
                      ? 'rgba(79,110,247,0.25)'
                      : 'rgba(255,255,255,0.05)',
                    color: type === t.value
                      ? 'var(--ft-primary-light)'
                      : 'var(--ft-text-sec)',
                    border: type === t.value
                      ? '1px solid rgba(79,110,247,0.4)'
                      : '1px solid transparent',
                  }}
                >
                  <span className="mr-1">{t.emoji}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Start & End Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
                开始时间
              </Label>
              <input
                type="datetime-local"
                value={startStr}
                onChange={(e) => handleStartChange(e.target.value)}
                className="ft-input w-full text-xs"
              />
            </div>
            <div>
              <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
                结束时间
              </Label>
              <input
                type="datetime-local"
                value={endStr}
                onChange={(e) => setEndStr(e.target.value)}
                className="ft-input w-full text-xs"
              />
            </div>
          </div>

          {/* Energy Level */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <Label className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>
                能量级别
              </Label>
              <span className="text-xs font-medium" style={{ color: 'var(--ft-accent2)' }}>
                {energyLevel[0]} — {energyLabel[energyLevel[0] - 1]}
              </span>
            </div>
            <Slider
              value={energyLevel}
              onValueChange={setEnergyLevel}
              min={1}
              max={10}
              step={1}
              className="w-full"
            />
          </div>

          {/* Breath Gap */}
          <div className="flex items-center justify-between">
            <Label className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>
              呼吸间隙（会议前后自动预留5分钟）
            </Label>
            <Switch
              checked={hasBreathGap}
              onCheckedChange={setHasBreathGap}
            />
          </div>

          {/* Location */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
              地点 <span style={{ color: 'var(--ft-text-ter)' }}>(可选)</span>
            </Label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="例如：会议室A、线上..."
              className="ft-input w-full"
            />
          </div>

          {/* Description */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>
              备注 <span style={{ color: 'var(--ft-text-ter)' }}>(可选)</span>
            </Label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="添加详细描述..."
              rows={2}
              className="ft-input w-full text-xs resize-none"
            />
          </div>

          {/* Error */}
          {error && (
            <div
              className="text-xs px-3 py-2 rounded-lg"
              style={{
                background: 'rgba(255,107,138,0.1)',
                color: 'var(--ft-accent)',
                border: '1px solid rgba(255,107,138,0.2)',
              }}
            >
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={createSchedule.isPending}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-50"
            style={{
              background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))',
            }}
          >
            {createSchedule.isPending ? '创建中...' : '创建日程'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
