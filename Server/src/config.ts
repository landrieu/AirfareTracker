import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const envFile = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Missing setting ${name}. See Server/.env.example.`)
  return value
}

// Read when used, so tests and the local database can set them first.
export const config = {
  get mongoUri() {
    return required('MONGODB_URI')
  },
  get authSecret() {
    return required('AUTH_SECRET')
  },
  get appUrl() {
    return process.env.APP_URL ?? 'http://localhost:5180/'
  },
  get port() {
    return Number(process.env.PORT ?? 8089)
  },
  get mail() {
    const { MAIL_USER: user, MAIL_PASSWORD: password } = process.env
    return user && password ? { user, password } : null
  },
}

export const API_PATH = '/airfares-tracker/api/graphql'
