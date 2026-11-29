/**
 * Returns YYYY-MM-DD in the user's local timezone (avoids UTC rollover bugs
 * such as toISOString().split("T")[0] jumping to tomorrow after 6 PM in UTC-6).
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns YYYY-MM-DD in a specific IANA timezone (useful on Node/Vercel servers
 * running in UTC when stamping dates for Mexico users).
 */
export function getTimeZoneIsoDate(
  date: Date = new Date(),
  timeZone: string = "America/Mexico_City"
): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local date if Intl timezone is unavailable
  }
  return getLocalIsoDate(date);
}
