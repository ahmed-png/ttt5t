import 'dotenv/config'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parse as parseEnv } from 'dotenv'
import express from 'express'
import { z } from 'zod'
import { createApp } from './app.js'
import { getDatabaseFromEnvironment } from './db.js'

const bootstrapAdminSchema = z.object({
  BOOTSTRAP_ADMIN_FULL_NAME: z.string().trim().min(2).max(100),
  BOOTSTRAP_ADMIN_USERNAME: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/),
  BOOTSTRAP_ADMIN_EMAIL: z.string().trim().email().max(254),
}).strict()

const bootstrapPath = resolve(process.cwd(), '.env.bootstrap')
const bootstrapAdmin = existsSync(bootstrapPath)
  ? (() => {
      const values = bootstrapAdminSchema.parse(parseEnv(readFileSync(bootstrapPath)))
      return {
        fullName: values.BOOTSTRAP_ADMIN_FULL_NAME,
        username: values.BOOTSTRAP_ADMIN_USERNAME.toLowerCase(),
        email: values.BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
      }
    })()
  : undefined

const isProduction = process.env.NODE_ENV === 'production'
const allowedOrigins = (process.env.APP_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0)

if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
}

if (isProduction) {
  if (!process.env.DATABASE_PATH) {
    throw new Error('DATABASE_PATH must point to persistent storage in production.')
  }
  if (!allowedOrigins.length) {
    throw new Error('APP_ORIGINS must be configured in production.')
  }
  for (const origin of allowedOrigins) {
    let parsedOrigin: URL
    try {
      parsedOrigin = new URL(origin)
    } catch {
      throw new Error(`APP_ORIGINS contains an invalid origin: ${origin}`)
    }
    if (parsedOrigin.origin !== origin || parsedOrigin.protocol !== 'https:') {
      throw new Error(`Production APP_ORIGINS must contain exact HTTPS origins: ${origin}`)
    }
  }
}

const db = getDatabaseFromEnvironment()
const app = createApp(db, {
  allowedOrigins,
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 8),
  trustProxyHops,
  bootstrapAdmin,
})

if (isProduction) {
  const publicDirectory = resolve(process.cwd(), 'dist')
  app.use(express.static(publicDirectory, { index: false }))
  app.use('/ttt5t', express.static(publicDirectory, { index: false }))
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      res.sendFile(resolve(publicDirectory, 'index.html'))
      return
    }
    next()
  })
}

const port = Number(process.env.API_PORT ?? 4174)
if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
  db.close()
  throw new Error('API_PORT must be an integer between 1 and 65535.')
}
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Dijla API listening on http://127.0.0.1:${port}`)
})

let shuttingDown = false
const shutdown = () => {
  if (shuttingDown) return
  shuttingDown = true
  server.close(() => {
    db.close()
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
