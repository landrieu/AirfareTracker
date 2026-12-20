import { fromDay, type Day } from '../domain/dates.ts'

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)

export const formatDay = (day: Day): string =>
  fromDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function formatRange(days: Day[]): string {
  const first = formatDay(days[0])
  return days.length === 1 ? first : `${first} to ${formatDay(days[days.length - 1])}`
}

interface PageContent {
  title: string
  lines: string[]
  button: { label: string; url: string }
}

export const page = ({ title, lines, button }: PageContent): string => `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;background:#0c1030;padding:32px 16px;font:16px/1.6 Barlow,Helvetica,Arial,sans-serif">
    <div style="max-width:520px;margin:auto;background:#fff;color:#14183c;border-radius:8px;padding:32px">
      <p style="margin:0 0 20px;font-weight:600">Airfare Tracker</p>
      <h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${escapeHtml(title)}</h1>
      ${lines.map((line) => `<p style="margin:0 0 8px">${escapeHtml(line)}</p>`).join('\n      ')}
      <p style="margin:24px 0 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#0c1030;color:#fff;text-decoration:none;padding:12px 22px;border-radius:4px">${escapeHtml(button.label)}</a></p>
    </div>
  </body>
</html>`
