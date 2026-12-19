import 'dotenv/config'
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, renameSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import Database from 'better-sqlite3'
import type { Database as DatabaseInstance } from 'better-sqlite3'
import { getDatabaseFromEnvironment } from './db.js'

function assertHealthyDatabase(databasePath: string): void {
  const database = new Database(databasePath, { readonly: true, fileMustExist: true })
  try {
    const integrity = database.pragma('quick_check') as { quick_check: string }[]
    if (integrity.length !== 1 || integrity[0]?.quick_check !== 'ok') {
      throw new Error(`DATABASE_INTEGRITY_CHECK_FAILED: ${databasePath}`)
    }
    const foreignKeyViolations = database.pragma('foreign_key_check') as unknown[]
    if (foreignKeyViolations.length > 0) {
      throw new Error(`DATABASE_FOREIGN_KEY_CHECK_FAILED: ${databasePath}`)
    }
  } finally {
    database.close()
  }
}

export async function createDatabaseBackup(
  database: DatabaseInstance,
  liveDatabasePath: string,
  destinationPath: string,
): Promise<string> {
  const livePath = resolve(liveDatabasePath)
  const destination = resolve(destinationPath)
  if (livePath === destination) throw new Error('BACKUP_DESTINATION_IS_LIVE_DATABASE')
  mkdirSync(dirname(destination), { recursive: true, mode: 0o700 })
  let reserved = false
  try {
    const reservation = openSync(destination, 'wx', 0o600)
    closeSync(reservation)
    reserved = true
    await database.backup(destination)
    chmodSync(destination, 0o600)
    assertHealthyDatabase(destination)
    return destination
  } catch (error) {
    if (reserved && existsSync(destination)) rmSync(destination)
    throw error
  }
}

export async function restoreDatabaseBackup(
  liveDatabasePath: string,
  backupPath: string,
): Promise<{ safetyBackupPath: string }> {
  const livePath = resolve(liveDatabasePath)
  const sourcePath = resolve(backupPath)
  if (!existsSync(livePath)) throw new Error('LIVE_DATABASE_NOT_FOUND')
  if (!existsSync(sourcePath)) throw new Error('BACKUP_FILE_NOT_FOUND')
  if (livePath === sourcePath) throw new Error('RESTORE_SOURCE_IS_LIVE_DATABASE')

  assertHealthyDatabase(sourcePath)
  const restoreId = randomUUID()
  const safetyBackupPath = `${livePath}.pre-restore-${restoreId.slice(0, 8)}.sqlite`
  const stagingPath = `${livePath}.restore-${restoreId}.sqlite`
  const displacedPath = `${livePath}.previous-${restoreId}.sqlite`
  const liveDatabase = new Database(livePath)
  let sourceDatabase: DatabaseInstance | undefined
  let liveClosed = false

  try {
    await createDatabaseBackup(liveDatabase, livePath, safetyBackupPath)
    sourceDatabase = new Database(sourcePath, { readonly: true, fileMustExist: true })
    await createDatabaseBackup(sourceDatabase, sourcePath, stagingPath)

    const checkpoint = liveDatabase.pragma('wal_checkpoint(TRUNCATE)') as { busy: number }[]
    if (checkpoint[0]?.busy) throw new Error('DATABASE_CHECKPOINT_BUSY')
    sourceDatabase.close()
    sourceDatabase = undefined
    liveDatabase.close()
    liveClosed = true

    renameSync(livePath, displacedPath)
    try {
      renameSync(stagingPath, livePath)
      assertHealthyDatabase(livePath)
    } catch (error) {
      if (existsSync(livePath)) rmSync(livePath)
      renameSync(displacedPath, livePath)
      throw error
    }
    rmSync(displacedPath)
    return { safetyBackupPath }
  } finally {
    sourceDatabase?.close()
    if (!liveClosed) liveDatabase.close()
    if (existsSync(stagingPath)) rmSync(stagingPath)
  }
}

function usage(): never {
  throw new Error([
    'Usage:',
    '  npm run db:backup [destination.sqlite]',
    '  npm run db:restore -- <backup.sqlite> --confirm-restore',
    'Stop the application before restoring the live database.',
  ].join('\n'))
}

async function main(): Promise<void> {
  const [, , command, ...args] = process.argv
  const livePath = resolve(process.env.DATABASE_PATH ?? resolve(process.cwd(), 'data', 'dijla.sqlite'))
  if (command === 'backup' && args.length <= 1) {
    const defaultName = `dijla-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.sqlite`
    const destination = resolve(args[0] ?? resolve(process.cwd(), 'backups', defaultName))
    const database = getDatabaseFromEnvironment()
    try {
      const backupPath = await createDatabaseBackup(database, livePath, destination)
      console.log(`Verified database backup created at: ${backupPath}`)
    } finally {
      database.close()
    }
    return
  }
  if (command === 'restore' && args.length === 2 && args[1] === '--confirm-restore') {
    const backupPath = resolve(args[0]!)
    console.warn('Restore will replace the live database. The application must be stopped.')
    const result = await restoreDatabaseBackup(livePath, backupPath)
    console.log(`Database restored from: ${backupPath}`)
    console.log(`Pre-restore safety backup: ${result.safetyBackupPath}`)
    return
  }
  usage()
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
