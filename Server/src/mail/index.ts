import nodemailer from 'nodemailer'
import { config } from '../config.ts'
import type { Day } from '../domain/dates.ts'
import { formatDay, formatRange, page } from './page.ts'

interface Email {
  subject: string
  html: string
}

/** Returns whether the email left. A failed email never undoes what the person did. */
export async function send(to: string, { subject, html }: Email): Promise<boolean> {
  const account = config.mail
  if (!account) {
    console.log(`Email not sent, no mail account is set. To: ${to}. Subject: ${subject}\n${html.match(/href="[^"]+"/)?.[0] ?? ''}`)
    return false
  }
  try {
    const transport = nodemailer.createTransport({ service: 'gmail', auth: { user: account.user, pass: account.password } })
    await transport.sendMail({ from: `Airfare Tracker <${account.user}>`, to, subject, html })
    return true
  } catch (error) {
    console.error('Email failed:', (error as Error).message)
    return false
  }
}

export const activationEmail = (token: string): Email => ({
  subject: 'Activate your Airfare Tracker account',
  html: page({
    title: 'Activate your account',
    lines: ['Your account is ready. Activate it to follow your trackers in one place.', 'The link works for 7 days.'],
    button: { label: 'Activate account', url: `${config.appUrl}#/activate/${token}` },
  }),
})

export interface TrackerEmail {
  id: string
  from: string
  to: string
  startDates: Day[]
  endDates: Day[]
}

export const trackerEmail = ({ id, from, to, startDates, endDates }: TrackerEmail): Email => ({
  subject: `Tracking ${from} to ${to}`,
  html: page({
    title: `${from} to ${to}`,
    lines: [`Leaving ${formatRange(startDates)}`, `Returning ${formatRange(endDates)}`, `Tracker ID: ${id}`],
    button: { label: 'See prices', url: `${config.appUrl}#/tracker/${id}` },
  }),
})

export interface AlertEmail {
  id: string
  from: string
  to: string
  alertPrice: number
  fares: { startDate: Day; endDate: Day; price: number }[]
}

export const alertEmail = ({ id, from, to, alertPrice, fares }: AlertEmail): Email => ({
  subject: `${from} to ${to} is now €${Math.round(fares[0].price)}`,
  html: page({
    title: `${from} to ${to} is under €${alertPrice}`,
    lines: [
      ...fares.map(({ startDate, endDate, price }) => `${formatDay(startDate)} to ${formatDay(endDate)}: €${price}`),
      'This tracker is now paused. You can turn it back on from My trackers.',
    ],
    button: { label: 'See prices', url: `${config.appUrl}#/tracker/${id}` },
  }),
})
