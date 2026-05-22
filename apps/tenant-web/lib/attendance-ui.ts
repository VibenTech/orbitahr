/** Local calendar date as YYYY-MM-DD (avoids UTC shift from toISOString). */
export function formatLocalYMD(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export type AttendanceStatsPayload = {
  totalEmployees?: number
  presentToday?: number
  lateToday?: number
  absentToday?: number
  today?: {
    present?: number
    late?: number
    absent?: number
    total?: number
  }
}

export function normalizeAttendanceStats(stats: AttendanceStatsPayload | null | undefined) {
  const total = stats?.totalEmployees ?? stats?.today?.total ?? 0
  const presentToday = stats?.presentToday ?? stats?.today?.present ?? 0
  const lateToday = stats?.lateToday ?? stats?.today?.late ?? 0
  const absentToday = stats?.absentToday ?? stats?.today?.absent ?? 0
  return { totalEmployees: total, presentToday, lateToday, absentToday }
}
