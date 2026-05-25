// Simple date formatting utilities (no external deps)

const pad = (n: number) => n.toString().padStart(2, '0')

const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const weekDaysShort = ['日', '一', '二', '三', '四', '五', '六']


export function format(date: Date | string, fmt: string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  if (isNaN(d.getTime())) return ''

  const replacements: Record<string, string> = {
    'yyyy': d.getFullYear().toString(),
    'MM': pad(d.getMonth() + 1),
    'M': (d.getMonth() + 1).toString(),
    'dd': pad(d.getDate()),
    'd': d.getDate().toString(),
    'HH': pad(d.getHours()),
    'H': d.getHours().toString(),
    'mm': pad(d.getMinutes()),
    'ss': pad(d.getSeconds()),
    'EEEE': weekDays[d.getDay()],
    'EEE': weekDaysShort[d.getDay()],
  }

  let result = fmt
  for (const [key, val] of Object.entries(replacements)) {
    result = result.replace(key, val)
  }
  return result
}

export function startOfDay(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function endOfDay(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : new Date(date)
  d.setHours(23, 59, 59, 999)
  return d
}

export function startOfWeek(date: Date | string): Date {
  const d = startOfDay(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d
}

export function addDays(date: Date | string, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export function isSameDay(a: Date | string, b: Date | string): boolean {
  const da = typeof a === 'string' ? new Date(a) : a
  const db = typeof b === 'string' ? new Date(b) : b
  return da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
}

export function subDays(date: Date | string, days: number): Date {
  return addDays(date, -days)
}

export function getWeekDates(date: Date): Date[] {
  const monday = startOfWeek(date)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

// ─── Month helpers ───────────────────────────────────────────────

export function startOfMonth(date: Date | string): Date {
  const d = startOfDay(date)
  d.setDate(1)
  return d
}

export function endOfMonth(date: Date | string): Date {
  const d = startOfMonth(date)
  d.setMonth(d.getMonth() + 1)
  d.setDate(0)
  d.setHours(23, 59, 59, 999)
  return d
}

export function addMonths(date: Date | string, months: number): Date {
  const d = new Date(date)
  d.setMonth(d.getMonth() + months)
  return d
}

export function isSameMonth(a: Date | string, b: Date | string): boolean {
  const da = typeof a === 'string' ? new Date(a) : a
  const db = typeof b === 'string' ? new Date(b) : b
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth()
}

// Returns array of 42 dates (6 rows x 7 cols) to render a month grid
export function getMonthGrid(date: Date): Date[] {
  const firstDay = startOfMonth(date)
  const start = new Date(firstDay)
  // Monday-start: shift so day 0 (Sun) -> 6, day 1 (Mon) -> 0
  const dayOfWeek = firstDay.getDay()
  const offset = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  start.setDate(start.getDate() - offset)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}
