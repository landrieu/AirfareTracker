import { GraphQLError } from 'graphql'
import type { FieldError } from '../domain/trackers.ts'

/** Something the person can correct, with the fields to point at. */
export const inputError = (...fields: FieldError[]): GraphQLError =>
  new GraphQLError(fields.map(({ message }) => message).join(' '), { extensions: { code: 'BAD_USER_INPUT', fields } })

export const notAllowed = (message = 'Log in to do this.'): GraphQLError =>
  new GraphQLError(message, { extensions: { code: 'UNAUTHENTICATED' } })

export const notFound = (message: string): GraphQLError => new GraphQLError(message, { extensions: { code: 'NOT_FOUND' } })
