import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { after, before, beforeEach, test } from 'node:test'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { API_PATH } from '../config.ts'
import { connect, disconnect } from '../database/index.ts'
import { cleanup } from '../cleanup/cleanup.ts'
import { Airfare, Tracker, User, Visit } from '../database/models.ts'
import { DEMO, seed } from '../dev/seed.ts'
import { addDays, toDay } from '../domain/dates.ts'
import { scan } from '../scan/scan.ts'
import { sources } from '../scan/sources.example/index.ts'
import { createApp } from './app.ts'
import { activationToken } from './auth.ts'
import { resetLimits } from './limits.ts'

let mongo: MongoMemoryServer
let server: Server

before(async () => {
  mongo = await MongoMemoryServer.create()
  process.env.AUTH_SECRET = 'test'
  process.env.MAIL_USER = ''
  await connect(mongo.getUri('test'))
  await seed()
  server = (await createApp()).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
})

after(async () => {
  server.close()
  await disconnect()
  await mongo.stop()
})

interface Reply {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any
  errors?: { message: string; extensions: { code: string; fields?: { field: string }[] } }[]
}

async function call(query: string, variables: object = {}, token = ''): Promise<Reply> {
  const { port } = server.address() as AddressInfo
  const response = await fetch(`http://127.0.0.1:${port}${API_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify({ query, variables }),
  })
  return (await response.json()) as Reply
}

const LOG_IN = 'mutation($email:String!,$password:String!){logIn(email:$email,password:$password){token role}}'
const logIn = async (email: string, password = DEMO.password): Promise<string> =>
  (await call(LOG_IN, { email, password })).data.logIn.token

const today = toDay(new Date())
const input = (email?: string) => ({
  from: 'SYD', to: 'PAR', email, alertPrice: 5000,
  departFrom: addDays(today, 30), departTo: addDays(today, 31), returnFrom: addDays(today, 40), returnTo: addDays(today, 40),
})
const CREATE = 'mutation($input:TrackerInput!){createTracker(input:$input){id emailSent}}'

beforeEach(resetLimits)

test('password guessing is slowed down', async () => {
  const LOG_IN = 'mutation($email:String!,$password:String!){logIn(email:$email,password:$password){token}}'
  const codes = []
  for (let i = 0; i < 11; i++) codes.push((await call(LOG_IN, { email: DEMO.email, password: 'not-the-password' })).errors?.[0].extensions.code)
  assert.equal(codes.filter((code) => code === 'TOO_MANY_REQUESTS').length, 1)
})

test('lists every route, with prices only where there are recent ones', async () => {
  const { data } = await call('{routes{id from{city} to{city} bestPrice usualPrice checkedAt windows{price startDate history{price}} history{price}}}')
  assert.equal(data.routes.length, 39)
  assert.equal(data.routes[0].windows.length, 5)
  assert.ok(data.routes[0].history.length > 80)
  assert.equal(data.routes[38].bestPrice, null)
  const { data: one } = await call('query($id:ID!){route(id:$id){from{city}}}', { id: data.routes[0].id })
  assert.equal(one.route.from.city, 'Sydney')
})

test('personal data and other people’s trackers stay private', async () => {
  const tracker = (await Tracker.findOne({ userEmail: DEMO.email, to: 'PAR' }))!
  const { data } = await call('query($id:ID!){tracker(id:$id){canEdit from{city} options{price}}}', { id: tracker.id })
  assert.equal(data.tracker.canEdit, false)
  assert.equal(data.tracker.options.length, 6)

  const REMOVE = 'mutation($id:ID!){deleteTracker(id:$id)}'
  assert.equal((await call(REMOVE, { id: tracker.id })).errors?.[0].extensions.code, 'UNAUTHENTICATED')
  await User.create({ email: 'other@example.com', password: (await User.findOne({ email: DEMO.email }))!.password, role: 'USER', isActive: true })
  const other = await logIn('other@example.com')
  assert.equal((await call(REMOVE, { id: tracker.id }, other)).errors?.[0].extensions.code, 'NOT_FOUND')
  assert.equal((await call('{myTrackers{id}}')).errors?.[0].extensions.code, 'UNAUTHENTICATED')
  assert.equal((await call('{admin{users}}', {}, other)).errors?.[0].extensions.code, 'UNAUTHENTICATED')
  assert.ok(await Tracker.findById(tracker.id))
})

test('the route list cannot be used to open or delete a route as a tracker', async () => {
  const route = (await Tracker.findOne({ type: 'F' }))!
  assert.equal((await call('query($id:ID!){tracker(id:$id){id}}', { id: route.id })).data.tracker, null)
  const admin = await logIn(DEMO.admin)
  assert.equal((await call('mutation($id:ID!){deleteTracker(id:$id)}', { id: route.id }, admin)).errors?.[0].extensions.code, 'NOT_FOUND')
})

test('visitors can follow three trips', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await call(CREATE, { input: input('visitor@example.com') })).errors, undefined)
  const { errors } = await call(CREATE, { input: input('visitor@example.com') })
  assert.equal(errors?.[0].extensions.fields?.[0].field, 'form')
  assert.equal((await call(CREATE, { input: input('nope') })).errors?.[0].extensions.fields?.[0].field, 'email')
})

test('an account must be activated by email, then owns its earlier trackers', async () => {
  const email = 'visitor@example.com'
  await call('mutation($e:String!,$p:String!){register(email:$e,password:$p)}', { e: email, p: 'secret-enough' })
  assert.equal((await call(LOG_IN, { email, password: 'secret-enough' })).errors?.[0].extensions.fields?.[0].field, 'email')
  const user = (await User.findOne({ email }))!
  const ACTIVATE = 'mutation($t:String!){activateAccount(token:$t)}'
  assert.ok((await call(ACTIVATE, { t: user.id })).errors)
  assert.equal((await call(ACTIVATE, { t: activationToken(user.id) })).data.activateAccount, true)
  const token = await logIn(email, 'secret-enough')
  assert.equal((await call('{myTrackers{id}}', {}, token)).data.myTrackers.length, 3)
  assert.ok((await call(LOG_IN, { email, password: 'wrong-password' })).errors)
})

test('an activation link does not work as a login', async () => {
  const user = (await User.findOne({ email: DEMO.email }))!
  assert.equal((await call('{myTrackers{id}}', {}, activationToken(user.id))).errors?.[0].extensions.code, 'UNAUTHENTICATED')
})

test('owners can change a tracker', async () => {
  const token = await logIn(DEMO.email)
  const { data } = await call('{myTrackers{id isActive}}', {}, token)
  const { id } = data.myTrackers.find((tracker: { isActive: boolean }) => tracker.isActive)
  const UPDATE = 'mutation($id:ID!,$a:Boolean,$p:Float){updateTracker(id:$id,isActive:$a,alertPrice:$p){isActive alertPrice}}'
  assert.deepEqual((await call(UPDATE, { id, a: false, p: 650 }, token)).data.updateTracker, { isActive: false, alertPrice: 650 })
  assert.equal((await call(UPDATE, { id, p: -1 }, token)).errors?.[0].extensions.fields?.[0].field, 'alertPrice')
  assert.deepEqual((await call(UPDATE, { id, a: true }, token)).data.updateTracker, { isActive: true, alertPrice: 650 })
})

test('a dry run writes nothing, a scan saves one fare per search', async () => {
  const before = await Airfare.countDocuments()
  const dry = await scan({ type: 'F', sources, dryRun: true })
  assert.deepEqual([dry.trackers, dry.searches, dry.fares], [39, 195, 195])
  assert.equal(await Airfare.countDocuments(), before)
  await scan({ type: 'F', sources })
  assert.equal(await Airfare.countDocuments(), before + 195)
})

test('one failing source does not stop the scan, and finished trips are switched off', async () => {
  const old = await Tracker.create({
    from: 'SYD', to: 'PAR', type: 'N', isActive: true, startDates: [new Date('2020-01-01')], endDates: [new Date('2020-01-08')], userEmail: 'a@example.com', sources: ['gone'],
  })
  const broken = { id: 'broken', name: 'Broken', search: () => Promise.reject(new Error('refused')) }
  const result = await scan({ type: 'N', sources: [broken, ...sources] })
  assert.ok(result.fares > 0)
  assert.equal(result.failures, result.fares)
  assert.equal((await Tracker.findById(old.id))?.isActive, false)
  // No mail account is set, so the alert stays on for the next scan.
  assert.ok(await Tracker.exists({ userEmail: 'visitor@example.com', isActive: true }))
})

test('the cleanup deletes only what is over a year old', async () => {
  const longAgo = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000)
  const route = (await Tracker.findOne({ type: 'F' }))!
  const fare = (await Airfare.findOne({ trackerId: route._id }).lean())!
  const { _id, ...copy } = fare
  await Airfare.collection.insertOne({ ...copy, createdAt: longAgo, updatedAt: longAgo })
  await Visit.collection.insertOne({ address: '203.0.113.9', createdAt: longAgo, updatedAt: longAgo })
  const trip = await Tracker.create({
    from: 'SYD', to: 'PAR', type: 'N', isActive: false, isAlertActive: false, userEmail: DEMO.email, sources: [],
    startDates: [new Date(longAgo.getTime() - 864e6)], endDates: [longAgo],
  })
  await User.updateOne({ email: DEMO.email }, { $push: { trackers: trip._id } })
  await Airfare.collection.insertOne({ ...copy, trackerId: trip._id, createdAt: new Date(), updatedAt: new Date() })
  const counts = async () => [await Airfare.countDocuments(), await Visit.countDocuments(), await Tracker.countDocuments()]
  const start = await counts()

  // Earlier tests may have left finished trips of their own.
  const found = await cleanup({ dryRun: true })
  assert.equal(found.airfares, 1)
  assert.equal(found.visits, 1)
  assert.ok(found.trackers >= 1)
  assert.deepEqual(await counts(), start)

  const deleted = await cleanup()
  assert.ok(deleted.airfares >= 2)
  assert.deepEqual([deleted.visits, deleted.trackers], [1, found.trackers])
  assert.deepEqual(await counts(), [start[0] - deleted.airfares, start[1] - 1, start[2] - found.trackers])
  assert.equal(await Airfare.countDocuments({ trackerId: trip._id }), 0)
  assert.equal(await Tracker.countDocuments({ type: 'F' }), 39)
  assert.ok(!(await User.findOne({ email: DEMO.email }))!.trackers.some((id) => id.equals(trip._id)))
})
