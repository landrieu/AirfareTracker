export const typeDefs = `#graphql
  type Airport {
    iataCode: String!
    name: String!
    city: String!
    country: String!
    latitude: Float!
    longitude: Float!
    isSingleAirport: Boolean!
  }

  type PricePoint {
    date: String!
    price: Float!
  }

  type TravelWindow {
    interval: String!
    length: String!
    startDate: String!
    endDate: String!
    price: Float!
    history: [PricePoint!]!
  }

  "A route followed for everyone. Prices cover the last 90 days."
  type Route {
    id: ID!
    from: Airport!
    to: Airport!
    checkedAt: String
    bestPrice: Float
    usualPrice: Float
    lowestPrice: Float
    highestPrice: Float
    windows: [TravelWindow!]!
    history: [PricePoint!]!
  }

  type FareOption {
    startDate: String!
    endDate: String!
    price: Float!
    checkedAt: String!
  }

  "A trip somebody asked to follow."
  type Tracker {
    id: ID!
    from: Airport!
    to: Airport!
    startDates: [String!]!
    endDates: [String!]!
    isActive: Boolean!
    isAlertActive: Boolean!
    alertPrice: Float
    canEdit: Boolean!
    options: [FareOption!]!
    history: [PricePoint!]!
  }

  type Session {
    token: String!
    email: String!
    role: String!
  }

  type CreatedTracker {
    id: ID!
    emailSent: Boolean!
  }

  type Visit {
    address: String!
    city: String
    country: String
    createdAt: String!
  }

  type TrackerSummary {
    id: ID!
    from: String!
    to: String!
    userEmail: String
    isActive: Boolean!
    createdAt: String!
  }

  type Admin {
    visits: Int!
    users: Int!
    routes: Int!
    trackers: Int!
    latestVisits: [Visit!]!
    latestTrackers: [TrackerSummary!]!
  }

  input TrackerInput {
    from: String!
    to: String!
    departFrom: String!
    departTo: String!
    returnFrom: String!
    returnTo: String!
    alertPrice: Float
    email: String
  }

  type Query {
    routes: [Route!]!
    route(id: ID!): Route
    airports(search: String!): [Airport!]!
    nearestAirport: Airport
    tracker(id: ID!): Tracker
    myTrackers: [Tracker!]!
    admin: Admin!
  }

  type Mutation {
    createTracker(input: TrackerInput!): CreatedTracker!
    updateTracker(id: ID!, isActive: Boolean, isAlertActive: Boolean, alertPrice: Float): Tracker!
    deleteTracker(id: ID!): Boolean!
    register(email: String!, password: String!): Boolean!
    activateAccount(token: String!): Boolean!
    logIn(email: String!, password: String!): Session!
  }
`
