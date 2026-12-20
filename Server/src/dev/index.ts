// Runs the API with a temporary database on this computer. Nothing here can reach the live data.
import { MongoMemoryServer } from 'mongodb-memory-server'

const mongo = await MongoMemoryServer.create()
process.env.MONGODB_URI = mongo.getUri('airTracker')
process.env.AUTH_SECRET = 'local-development-only'
process.env.APP_URL = 'http://localhost:5180/'
process.env.MAIL_USER = ''
process.env.MAIL_PASSWORD = ''
// Local visits have no public address, so pretend they come from Sydney.
process.env.LOCAL_PLACE ??= '-33.87,151.21'

const { connect } = await import('../database/index.ts')
const { DEMO, seed } = await import('./seed.ts')
await connect(process.env.MONGODB_URI)
await seed()
console.log(`Made-up prices loaded. Log in with ${DEMO.email} or ${DEMO.admin}, password ${DEMO.password}`)
await import('../index.ts')
