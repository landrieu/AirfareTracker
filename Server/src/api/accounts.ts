import bcrypt from 'bcryptjs'
import { Tracker, User } from '../database/models.ts'
import type { FieldError } from '../domain/trackers.ts'
import { activationEmail, send } from '../mail/index.ts'
import { activationToken, sessionToken, userToActivate } from './auth.ts'
import { inputError } from './errors.ts'
import type { SessionInfo } from './types.ts'

export const isEmail = (text: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)

function checkCredentials(email: string, password: string): void {
  const errors: FieldError[] = []
  if (!isEmail(email)) errors.push({ field: 'email', message: 'Enter a full email address.' })
  if (password.length < 6) errors.push({ field: 'password', message: 'Use at least 6 characters.' })
  // bcrypt ignores everything after 72 bytes.
  if (Buffer.byteLength(password) > 72) errors.push({ field: 'password', message: 'Use at most 72 characters.' })
  if (errors.length > 0) throw inputError(...errors)
}

export async function register(email: string, password: string): Promise<boolean> {
  checkCredentials(email, password)
  const existing = await User.findOne({ email })
  if (existing?.isActive) throw inputError({ field: 'email', message: 'This email already has an account. Log in instead.' })

  const hash = await bcrypt.hash(password, 10)
  let user = existing
  if (user) {
    // Never activated: the activation link was lost, so take the new password and send another.
    user.password = hash
    await user.save()
  } else {
    user = await User.create({ email, password: hash, role: 'USER', isActive: false, registrationDate: new Date(), trackers: [] })
  }
  return send(email, activationEmail(activationToken(user.id)))
}

export async function activateAccount(token: string): Promise<boolean> {
  const id = userToActivate(token)
  const user = id && (await User.findById(id))
  if (!user) throw inputError({ field: 'token', message: 'This link has expired. Register again to get a new one.' })
  if (!user.isActive) {
    user.isActive = true
    await user.save()
    // Trackers made with this address before the account existed.
    await Tracker.updateMany({ type: 'N', userEmail: user.email }, { $set: { userId: user.id } })
  }
  return true
}

export async function logIn(email: string, password: string): Promise<SessionInfo> {
  const user = await User.findOne({ email })
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw inputError({ field: 'password', message: 'The email or password is wrong.' })
  }
  if (!user.isActive) throw inputError({ field: 'email', message: 'Open the link in your activation email first.' })
  user.lastConnectionAt = new Date()
  await user.save()
  const role = user.role ?? 'USER'
  return { token: sessionToken({ id: user.id, email: user.email, role }), email: user.email, role }
}
