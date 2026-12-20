// node src/scan/index.ts [-t F|N] [--dry-run]
import { parseArgs } from 'node:util'
import { config } from '../config.ts'
import { connect, disconnect } from '../database/index.ts'
import { scan } from './scan.ts'
import { loadSources } from './source.ts'

const { values } = parseArgs({ options: { type: { type: 'string', short: 't' }, 'dry-run': { type: 'boolean' } } })
const { type, 'dry-run': dryRun } = values
if (type !== undefined && type !== 'F' && type !== 'N') throw new Error('Use -t F for routes or -t N for saved trackers.')

console.log(`${new Date().toISOString()} Scan ${type ?? 'all'}${dryRun ? ', saving nothing' : ''}`)
const sources = await loadSources()
await connect(config.mongoUri)
try {
  const { trackers, searches, failures, fares } = await scan({ type, sources, dryRun })
  console.log(`${new Date().toISOString()} ${trackers} trackers, ${searches} searches, ${failures} failed, ${fares} fares ${dryRun ? 'found' : 'saved'}`)
  if (searches > 0 && failures === searches) process.exitCode = 1
} finally {
  await disconnect()
}
