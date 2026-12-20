import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express5'
import express, { type Express, type Request } from 'express'
import { API_PATH } from '../config.ts'
import { memberFrom } from './auth.ts'
import { resolvers, type Context } from './resolvers.ts'
import { typeDefs } from './schema.ts'

// nginx sets X-Real-IP itself, so visitors can't make it up.
const visitorAddress = (request: Request): string =>
  (request.get('x-real-ip') ?? request.socket.remoteAddress ?? '').replace(/^::ffff:/, '')

export async function createApp(): Promise<Express> {
  const isProduction = process.env.NODE_ENV === 'production'
  const apollo = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    introspection: !isProduction,
    includeStacktraceInErrorResponses: false,
    formatError: (formatted) => {
      const code = formatted.extensions?.code
      if (code !== 'INTERNAL_SERVER_ERROR') return formatted
      console.error('Request failed:', formatted.message)
      return { message: 'Something went wrong on the server. Try again in a moment.', extensions: { code } }
    },
  })
  await apollo.start()

  const app = express()
  app.disable('x-powered-by')
  app.use(
    API_PATH,
    express.json({ limit: '50kb' }),
    expressMiddleware(apollo, {
      context: async ({ req }) => ({ member: memberFrom(req.get('authorization')), address: visitorAddress(req) }),
    }),
  )
  return app
}
