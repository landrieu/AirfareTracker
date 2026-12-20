import { createApp } from './api/app.ts'
import { config } from './config.ts'
import { connect } from './database/index.ts'

// Fails at start rather than at the first login.
void config.authSecret
await connect(config.mongoUri)
const app = await createApp()
app.listen(config.port, '127.0.0.1', () => console.log(`Airfare Tracker API on port ${config.port}`))
