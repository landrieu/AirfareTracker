// node src/cleanup/index.ts [--days 365] [--dry-run]
import { parseArgs } from 'node:util'
import { config } from '../config.ts'
import { connect, disconnect } from '../database/index.ts'
import { cleanup } from './cleanup.ts'

const { values } = parseArgs({ options: { days: { type: 'string', default: '365' }, 'dry-run': { type: 'boolean' } } })
const days = Number(values.days)
if (!Number.isInteger(days) || days < 120) throw new Error('Keep at least 120 days: the site shows the last 90.')
const dryRun = values['dry-run'] ?? false

await connect(config.mongoUri)
try {
  const { airfares, visits, trackers } = await cleanup({ days, dryRun })
  const verb = dryRun ? 'would delete' : 'deleted'
  console.log(`${new Date().toISOString()} Cleanup older than ${days} days ${verb} ${airfares} prices, ${visits} visits, ${trackers} finished trips`)
} finally {
  await disconnect()
}
