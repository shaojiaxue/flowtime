import { useState, useEffect } from 'react'
import { trpc } from '@/providers/trpc'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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

function toBeijingDatetimeLocal(d: Date): string {
  const beijing = new Date(d.getTime() + 8 * 60 * 60 * 1000)
  return beijing.toISOString().slice(0, 16)
}

function fromBeijingDatetimeLocal(str: string): Date {
  const beijing = new Date(str + ':00+08:00')
  return new Date(beijing.getTime() - 8 * 60 * 60 * 1000)
}

interface ScheduleData {
  id: number
  title: string
  type: string
  startTime: Date | string
  endTime: Date | string
  energyLevel: number
  hasBreathGap: boolean
  location?: string | null
  description?: string | null
}

interface EditScheduleDialogProps {
  schedule: ScheduleData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function EditScheduleDialog({ schedule, open, onOpenChange }: EditScheduleDialogProps) {
  const utils = trpc.useUtils()

  const [title, setTitle] = useState('')
  const [type, setType] = useState<string>('other')
  const [startStr, setStartStr] = useState('')
  const [endStr, setEndStr] = useState('')
  const [energyLevel, setEnergyLevel] = useState([5])
  const [hasBreathGap, setHasBreathGap] = useState(false)
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  // Populate form when schedule changes
  useEffect(() => {
    if (schedule) {
      setTitle(schedule.title)
      setType(schedule.type)
      const start = new Date(schedule.startTime)
      const end = new Date(schedule.endTime)
      setStartStr(toBeijingDatetimeLocal(start))
      setEndStr(toBeijingDatetimeLocal(end))
      setEnergyLevel([Number(schedule.energyLevel) || 5])
      setHasBreathGap(Boolean(schedule.hasBreathGap))
      setLocation(schedule.location || '')
      setDescription(schedule.description || '')
      setError('')
    }
  }, [schedule])

  const updateSchedule = trpc.schedule.update.useMutation({
    onSuccess: () => {
      utils.schedule.list.invalidate()
      utils.insight.invalidate?.()
      onOpenChange(false)
    },
    onError: (err) => {
      setError(err.message || '更新失败')
    },
  })

  const deleteSchedule = trpc.schedule.delete.useMutation({
    onSuccess: () => {
      utils.schedule.list.invalidate()
      onOpenChange(false)
    },
    onError: (err) => {
      setError(err.message || '删除失败')
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('请输入日程标题')
      return
    }
    if (!schedule) return

    const startTime = fromBeijingDatetimeLocal(startStr)
    const endTime = fromBeijingDatetimeLocal(endStr)

    if (endTime <= startTime) {
      setError('结束时间必须晚于开始时间')
      return
    }

    updateSchedule.mutate({
      id: schedule.id,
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

  function handleDelete() {
    if (!schedule) return
    if (!confirm('确定要删除这个日程吗？')) return
    deleteSchedule.mutate({ id: schedule.id })
  }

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
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            编辑日程
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {/* Title */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>标题 *</Label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="ft-input w-full" />
          </div>

          {/* Type */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>类型</Label>
            <div className="flex gap-1.5 flex-wrap">
              {SCHEDULE_TYPES.map((t) => (
                <button key={t.value} type="button" onClick={() => setType(t.value)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={{
                    background: type === t.value ? 'rgba(79,110,247,0.25)' : 'rgba(255,255,255,0.05)',
                    color: type === t.value ? 'var(--ft-primary-light)' : 'var(--ft-text-sec)',
                    border: type === t.value ? '1px solid rgba(79,110,247,0.4)' : '1px solid transparent',
                  }}>
                  <span className="mr-1">{t.emoji}</span>{t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>开始时间</Label>
              <input type="datetime-local" value={startStr} onChange={(e) => handleStartChange(e.target.value)} className="ft-input w-full text-xs" />
            </div>
            <div>
              <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>结束时间</Label>
              <input type="datetime-local" value={endStr} onChange={(e) => setEndStr(e.target.value)} className="ft-input w-full text-xs" />
            </div>
          </div>

          {/* Energy */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <Label className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>能量级别</Label>
              <span className="text-xs font-medium" style={{ color: 'var(--ft-accent2)' }}>{energyLevel[0]} — {energyLabel[energyLevel[0] - 1]}</span>
            </div>
            <Slider value={energyLevel} onValueChange={setEnergyLevel} min={1} max={10} step={1} className="w-full" />
          </div>

          {/* Breath Gap */}
          <div className="flex items-center justify-between">
            <Label className="text-xs" style={{ color: 'var(--ft-text-sec)' }}>呼吸间隙</Label>
            <Switch checked={hasBreathGap} onCheckedChange={setHasBreathGap} />
          </div>

          {/* Location */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>地点 <span style={{ color: 'var(--ft-text-ter)' }}>(可选)</span></Label>
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="会议室A、线上..." className="ft-input w-full" />
          </div>

          {/* Description */}
          <div>
            <Label className="text-xs mb-1.5 block" style={{ color: 'var(--ft-text-sec)' }}>备注 <span style={{ color: 'var(--ft-text-ter)' }}>(可选)</span></Label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="ft-input w-full text-xs resize-none" />
          </div>

          {error && (
            <div className="text-xs px-3 py-2 rounded-lg" style={{ background: 'rgba(255,107,138,0.1)', color: 'var(--ft-accent)', border: '1px solid rgba(255,107,138,0.2)' }}>
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <button type="button" onClick={handleDelete} disabled={deleteSchedule.isPending}
              className="flex-shrink-0 px-4 py-3 rounded-xl text-xs font-medium transition-all disabled:opacity-50"
              style={{ background: 'rgba(255,107,138,0.15)', color: 'var(--ft-accent)', border: '1px solid rgba(255,107,138,0.2)' }}>
              删除
            </button>
            <button type="submit" disabled={updateSchedule.isPending}
              className="flex-1 py-3 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--ft-primary), var(--ft-primary-dark))' }}>
              {updateSchedule.isPending ? '保存中...' : '保存修改'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
