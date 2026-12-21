export function formatSince(moment: Date, now: Date, locale: string): string {
  const seconds = Math.round((now.getTime() - moment.getTime()) / 1000);
  if (seconds < 60) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "second");
  }
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return relative.format(-minutes, "minute");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return relative.format(-hours, "hour");
  const days = Math.floor(hours / 24);
  if (days < 7) return relative.format(-days, "day");
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: moment.getUTCFullYear() === now.getUTCFullYear() ? undefined : "numeric",
  }).format(moment);
}

export function seriesFor(id: number): `series-${1 | 2 | 3 | 4 | 5 | 6}` {
  const index = (((id - 1) % 6) + 6) % 6;
  return `series-${(index + 1) as 1 | 2 | 3 | 4 | 5 | 6}`;
}
