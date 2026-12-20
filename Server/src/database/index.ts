import mongoose from 'mongoose'

export async function connect(uri: string): Promise<void> {
  await mongoose.connect(uri)
}

export async function disconnect(): Promise<void> {
  await mongoose.disconnect()
}
