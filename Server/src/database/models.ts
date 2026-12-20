import mongoose, { Schema, type HydratedDocument, type Types } from 'mongoose'

// Field names match the records saved since 2020, so old data keeps working.

export type TrackerType = 'F' | 'N' // F: route followed for everyone. N: tracker saved by a person.
export type Role = 'ADMIN' | 'USER'

/** When to travel, counted from the day of the scan: leave in "2w", stay "1w". */
export interface Occurrence {
  interval: string
  length: string
}

export interface TrackerRecord {
  from: string
  to: string
  isActive: boolean
  startDates: Date[]
  endDates: Date[]
  type: TrackerType
  occurrences: Occurrence[]
  sources: string[]
  isAlertActive?: boolean
  userEmail?: string
  userId?: string
  triggerPrice?: number
  createdAt: Date
  updatedAt: Date
}

export interface AirfareRecord {
  from: string
  to: string
  startDate: Date
  endDate: Date
  /** The price fields come from the 20 cheapest results. */
  minPrice: number
  maxPrice: number
  medianPrice: number
  averagePrice: number
  range: number
  nbResults: number
  source: string
  trackerId: Types.ObjectId
  occurrence?: Occurrence
  createdAt: Date
}

export interface AirportRecord {
  name: string
  iataCode: string
  type: string
  city: string
  country: string
  latitude: number
  longitude: number
  isSingleAirport: boolean
}

export interface UserRecord {
  email: string
  password: string
  role: Role
  isActive: boolean
  registrationDate?: Date
  lastConnectionAt?: Date | null
  trackers: Types.ObjectId[]
  createdAt: Date
}

export interface VisitRecord {
  address: string
  country?: string
  countryCode?: string
  region?: string
  regionName?: string
  city?: string
  zip?: string
  latitude?: string
  longitude?: string
  as?: string
  createdAt: Date
}

const isPersonal = function (this: unknown): boolean {
  return (this as TrackerRecord).type === 'N'
}

const trackerSchema = new Schema<TrackerRecord>(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    isActive: { type: Boolean, required: true },
    startDates: { type: [Date], required: isPersonal },
    endDates: { type: [Date], required: isPersonal },
    type: String,
    occurrences: [{ _id: false, interval: String, length: String }],
    sources: [String],
    isAlertActive: Boolean,
    userEmail: String,
    userId: String,
    triggerPrice: Number,
  },
  { timestamps: true },
)

const airfareSchema = new Schema<AirfareRecord>(
  {
    from: { type: String, required: true },
    to: { type: String, required: true },
    startDate: Date,
    endDate: Date,
    minPrice: Number,
    maxPrice: Number,
    medianPrice: Number,
    averagePrice: Number,
    range: Number,
    nbResults: Number,
    source: String,
    trackerId: Schema.Types.ObjectId,
    occurrence: Schema.Types.Mixed,
  },
  { timestamps: true },
)
airfareSchema.index({ trackerId: 1, createdAt: 1 })

const airportSchema = new Schema<AirportRecord>(
  {
    name: String,
    iataCode: String,
    type: String,
    city: String,
    country: String,
    latitude: Number,
    longitude: Number,
    isSingleAirport: Boolean,
  },
  { timestamps: true },
)

const userSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true },
    password: { type: String, required: true },
    role: String,
    isActive: Boolean,
    registrationDate: Date,
    lastConnectionAt: Date,
    trackers: [Schema.Types.ObjectId],
  },
  { timestamps: true },
)

const visitSchema = new Schema<VisitRecord>(
  {
    address: { type: String, required: true },
    country: String,
    countryCode: String,
    region: String,
    regionName: String,
    city: String,
    zip: String,
    latitude: String,
    longitude: String,
    as: String,
  },
  { timestamps: true },
)

export const Tracker = mongoose.model<TrackerRecord>('Tracker', trackerSchema)
export const Airfare = mongoose.model<AirfareRecord>('Airfare', airfareSchema)
export const Airport = mongoose.model<AirportRecord>('Airport', airportSchema)
export const User = mongoose.model<UserRecord>('User', userSchema)
export const Visit = mongoose.model<VisitRecord>('ips', visitSchema)

export type TrackerDocument = HydratedDocument<TrackerRecord>
