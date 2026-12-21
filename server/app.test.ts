import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { strFromU8, unzipSync } from 'fflate'
import request from 'supertest'
import type { Response } from 'supertest'
import { createApp } from './app.js'
import { createDatabase, createTrader, createTraderSession } from './db.js'
import { createDatabaseBackup, restoreDatabaseBackup } from './database-maintenance.js'
import type { Database as DatabaseInstance } from 'better-sqlite3'

const databases: DatabaseInstance[] = []
const validBusinessPhoto = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
  'base64',
)

function createTestApp() {
  const db = createDatabase(':memory:')
  databases.push(db)
  return createApp(db, {
    allowedOrigins: ['http://localhost:5173'],
    secureCookies: false,
  })
}

async function setupAdministrator(app: ReturnType<typeof createApp>): Promise<string> {
  const response = await request(app)
    .post('/api/setup/administrator')
    .send({
      fullName: 'مدير دجلة',
      email: 'admin@dijla.test',
      username: 'ali',
      password: 'StrongPass123!',
    })
    .expect(201)

  const cookies = response.headers['set-cookie']
  assert.ok(cookies)
  const cookieHeader = Array.isArray(cookies) ? cookies[0] : cookies
  assert.ok(cookieHeader)
  return cookieHeader.split(';')[0]!
}

afterEach(() => {
  for (const db of databases.splice(0)) db.close()
})

test('migrates older staff, trader, and order schemas without losing existing accounts', () => {
  const directory = mkdtempSync(join(tmpdir(), 'dijla-migration-'))
  const databasePath = join(directory, 'legacy.sqlite')
  const legacyDb = new Database(databasePath)
  legacyDb.exec(`
    CREATE TABLE staff_users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      job_title TEXT NOT NULL,
      role_id TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE trader_accounts (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      company_name TEXT NOT NULL,
      business_location TEXT NOT NULL DEFAULT '',
      business_photo BLOB,
      business_photo_mime TEXT,
      password_hash TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );
    CREATE TABLE orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id),
      trader_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      email TEXT NOT NULL,
      business_location TEXT NOT NULL DEFAULT '',
      requires_trader_review INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'submitted',
      delivery_method TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    INSERT INTO staff_users
      (id, full_name, email, job_title, role_id, password_hash, status, created_at)
    VALUES ('manager-id', 'Manager', 'manager@example.test', 'General manager',
      'general-manager', 'existing-hash', 'active', '2026-01-01T00:00:00.000Z');
  `)
  legacyDb.close()

  let migratedDb: DatabaseInstance | undefined
  try {
    migratedDb = createDatabase(databasePath)
    const row = migratedDb.prepare('SELECT username FROM staff_users WHERE id = ?').get('manager-id') as { username: string }
    assert.equal(row.username, 'ali')
    migratedDb.prepare(`
      INSERT INTO trader_accounts
        (id, full_name, email, phone, company_name, password_hash, created_at)
      VALUES ('legacy-trader', 'Legacy Trader', 'legacy@dijla.test', '+9647700000000',
        'Legacy Company', 'password-hash', '2026-01-01T00:00:00.000Z')
    `).run()
    migratedDb.prepare(`
      INSERT INTO orders
        (id, order_number, trader_id, trader_name, company_name, email,
          requires_trader_review, delivery_method, subtotal, created_at)
      VALUES ('legacy-order', 'DJ-LEGACY', 'legacy-trader', 'Legacy Trader',
        'Legacy Company', 'legacy@dijla.test', 0, 'company_pickup', 10000,
        '2026-01-01T00:00:00.000Z')
    `).run()
    const migratedTrader = migratedDb.prepare(
      'SELECT deferred_percent AS deferredPercent FROM trader_accounts WHERE id = ?',
    ).get('legacy-trader') as { deferredPercent: number }
    const migratedOrder = migratedDb.prepare(`
      SELECT deferred_percent AS deferredPercent, arrived_in_iraq_at AS arrivedInIraqAt,
        delivery_status AS deliveryStatus, shipping_cost AS shippingCost
      FROM orders WHERE id = ?
    `).get('legacy-order') as {
      deferredPercent: number
      arrivedInIraqAt: string | null
      deliveryStatus: string
      shippingCost: number
    }
    assert.equal(migratedTrader.deferredPercent, 30)
    assert.equal(migratedOrder.deferredPercent, 30)
    assert.equal(migratedOrder.arrivedInIraqAt, null)
    assert.equal(migratedOrder.deliveryStatus, 'pending')
    assert.equal(migratedOrder.shippingCost, 0)
  } finally {
    migratedDb?.close()
    rmSync(join(directory, 'legacy.sqlite'), { force: true })
    rmSync(join(directory, 'legacy.sqlite-wal'), { force: true })
    rmSync(join(directory, 'legacy.sqlite-shm'), { force: true })
    rmSync(directory, { recursive: true, force: true })
  }
})

test('creates verified database backups and restores with a pre-restore safety copy', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'dijla-backup-'))
  const livePath = join(directory, 'live.sqlite')
  const targetPath = join(directory, 'target.sqlite')
  const backupPath = join(directory, 'backup.sqlite')
  let liveDatabase: DatabaseInstance | undefined
  let targetDatabase: DatabaseInstance | undefined
  try {
    liveDatabase = createDatabase(livePath)
    liveDatabase.prepare(`
      INSERT INTO audit_log (id, actor_id, action, resource_type, resource_id, details_json, created_at)
      VALUES ('backup-fixture', NULL, 'backup.fixture', 'test', NULL, '{}', ?)
    `).run(new Date().toISOString())
    await createDatabaseBackup(liveDatabase, livePath, backupPath)
    liveDatabase.close()
    liveDatabase = undefined

    targetDatabase = createDatabase(targetPath)
    targetDatabase.prepare(`
      INSERT INTO audit_log (id, actor_id, action, resource_type, resource_id, details_json, created_at)
      VALUES ('target-fixture', NULL, 'target.fixture', 'test', NULL, '{}', ?)
    `).run(new Date().toISOString())
    targetDatabase.close()
    targetDatabase = undefined

    const restored = await restoreDatabaseBackup(targetPath, backupPath)
    assert.ok(restored.safetyBackupPath)
    const restoredDatabase = new Database(targetPath, { readonly: true })
    assert.equal(
      (restoredDatabase.prepare('SELECT COUNT(*) AS count FROM audit_log WHERE action = ?')
        .get('backup.fixture') as { count: number }).count,
      1,
    )
    assert.equal(
      (restoredDatabase.prepare('SELECT COUNT(*) AS count FROM audit_log WHERE action = ?')
        .get('target.fixture') as { count: number }).count,
      0,
    )
    restoredDatabase.close()

    const safetyDatabase = new Database(restored.safetyBackupPath, { readonly: true })
    assert.equal(
      (safetyDatabase.prepare('SELECT COUNT(*) AS count FROM audit_log WHERE action = ?')
        .get('target.fixture') as { count: number }).count,
      1,
    )
    safetyDatabase.close()

    const brokenBackup = join(directory, 'broken.sqlite')
    writeFileSync(brokenBackup, 'not a sqlite database')
    await assert.rejects(() => restoreDatabaseBackup(targetPath, brokenBackup))
    const stillRestored = new Database(targetPath, { readonly: true })
    assert.equal(
      (stillRestored.prepare('SELECT COUNT(*) AS count FROM audit_log WHERE action = ?')
        .get('backup.fixture') as { count: number }).count,
      1,
    )
    stillRestored.close()
  } finally {
    liveDatabase?.close()
    targetDatabase?.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('creates the manager from a private bootstrap profile without exposing it in setup status', async () => {
  const db = createDatabase(':memory:')
  databases.push(db)
  const app = createApp(db, {
    allowedOrigins: ['http://localhost:5173'],
    secureCookies: false,
    bootstrapAdmin: {
      fullName: 'علي احمد',
      username: 'ali',
      email: 'a7444197@gmail.com',
    },
  })

  await request(app)
    .get('/api/setup/status')
    .expect(200, { needsAdministrator: true, usesBootstrapProfile: true })
  const setup = await request(app)
    .post('/api/setup/administrator')
    .send({ password: 'StrongPrivatePass123!' })
    .expect(201)
  assert.equal(setup.body.user.fullName, 'علي احمد')
  assert.equal(setup.body.user.username, 'ali')
  assert.equal(setup.body.user.email, 'a7444197@gmail.com')
})

test('rejects invalid session and reverse-proxy configuration', () => {
  const db = createDatabase(':memory:')
  databases.push(db)
  assert.throws(
    () => createApp(db, { sessionTtlHours: Number.NaN }),
    /SESSION_TTL_HOURS must be a positive number/,
  )
  assert.throws(
    () => createApp(db, { trustProxyHops: 1.5 }),
    /TRUST_PROXY_HOPS must be a non-negative integer/,
  )
})

test('rate-limits failed sign-ins per account without blocking other traders behind the same network', async () => {
  const app = createTestApp()
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await request(app)
      .post('/api/trader-auth/login')
      .send({ email: 'blocked-trader@dijla.test', password: 'WrongPassword123!' })
      .expect(401)
  }
  await request(app)
    .post('/api/trader-auth/login')
    .send({ email: 'blocked-trader@dijla.test', password: 'WrongPassword123!' })
    .expect(429)
  await request(app)
    .post('/api/trader-auth/login')
    .send({ email: 'another-trader@dijla.test', password: 'WrongPassword123!' })
    .expect(401)
})

test('creates the first general manager once and issues a protected session', async () => {
  const app = createTestApp()
  await request(app).get('/api/setup/status').expect(200, {
    needsAdministrator: true,
    usesBootstrapProfile: false,
  })

  const cookie = await setupAdministrator(app)
  const profile = await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200)
  assert.equal(profile.body.user.email, 'admin@dijla.test')
  assert.equal(profile.body.user.roleId, 'general-manager')
  assert.ok(profile.body.user.permissions.includes('roles.manage'))
  await request(app)
    .post('/api/auth/login')
    .send({ identifier: 'ALI', password: 'StrongPass123!' })
    .expect(200)

  await request(app)
    .post('/api/setup/administrator')
    .send({
      fullName: 'Second manager',
      email: 'second@dijla.test',
      username: 'second-manager',
      password: 'AnotherStrong123!',
    })
    .expect(409)
})

test('allows an administrator to update profile and rotate their password', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const secondLogin = await request(app)
    .post('/api/auth/login')
    .send({ identifier: 'ali', password: 'StrongPass123!' })
    .expect(200)
  const secondCookies = secondLogin.headers['set-cookie']
  assert.ok(secondCookies)
  const secondCookie = (Array.isArray(secondCookies) ? secondCookies[0] : secondCookies).split(';')[0]!

  const profile = await request(app)
    .patch('/api/auth/profile')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'علي احمد',
      username: 'ali',
      email: 'ali@dijla.test',
    })
    .expect(200)
  assert.equal(profile.body.user.email, 'ali@dijla.test')

  await request(app)
    .patch('/api/auth/password')
    .set('Cookie', managerCookie)
    .send({ currentPassword: 'wrong-current', newPassword: 'NewStrongPass123!' })
    .expect(400)
  await request(app)
    .patch('/api/auth/password')
    .set('Cookie', managerCookie)
    .send({ currentPassword: 'StrongPass123!', newPassword: '12345' })
    .expect(400)
  await request(app)
    .patch('/api/auth/password')
    .set('Cookie', managerCookie)
    .send({ currentPassword: 'StrongPass123!', newPassword: 'NewStrongPass123!' })
    .expect(204)

  await request(app).get('/api/auth/me').set('Cookie', managerCookie).expect(200)
  await request(app).get('/api/auth/me').set('Cookie', secondCookie).expect(401)
  await request(app)
    .post('/api/auth/login')
    .send({ identifier: 'ali', password: 'StrongPass123!' })
    .expect(401)
  await request(app)
    .post('/api/auth/login')
    .send({ identifier: 'ali', password: 'NewStrongPass123!' })
    .expect(200)
})

test('allows the general manager to create a limited role and staff account', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const roleResponse = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({
      name: 'مروج المنتجات',
      description: 'عرض الكتالوج فقط',
      permissions: ['catalog.view', 'products.view'],
    })
    .expect(201)
  const roleId = roleResponse.body.role.id as string
  assert.equal(roleResponse.body.role.permissions.length, 2)

  const staffResponse = await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'موظف الكتالوج',
      email: 'catalog@dijla.test',
      jobTitle: 'مروج',
      roleId,
      password: 'StaffPassword123!',
    })
    .expect(201)
  const staffId = staffResponse.body.staff.id as string

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'catalog@dijla.test', password: 'StaffPassword123!' })
    .expect(200)
  const cookies = login.headers['set-cookie']
  assert.ok(cookies)
  const cookieHeader = Array.isArray(cookies) ? cookies[0] : cookies
  assert.ok(cookieHeader)
  const staffCookie = cookieHeader.split(';')[0]!

  const profile = await request(app).get('/api/auth/me').set('Cookie', staffCookie).expect(200)
  assert.deepEqual(new Set(profile.body.user.permissions), new Set(['catalog.view', 'products.view']))
  await request(app).get('/api/staff').set('Cookie', staffCookie).expect(403)
  await request(app).get('/api/roles').set('Cookie', staffCookie).expect(403)

  await request(app)
    .patch(`/api/staff/${staffId}`)
    .set('Cookie', managerCookie)
    .send({ jobTitle: 'مروج أول', roleId: 'accountant' })
    .expect(200)
  await request(app).get('/api/auth/me').set('Cookie', staffCookie).expect(401)

  await request(app)
    .patch(`/api/staff/${staffId}/status`)
    .set('Cookie', managerCookie)
    .send({ status: 'suspended' })
    .expect(200)
  await request(app).get('/api/auth/me').set('Cookie', staffCookie).expect(401)
})

test('registers traders with a separate pending-review session and supports login/logout', async () => {
  const app = createTestApp()
  await request(app)
    .post('/api/trader-auth/register')
    .send({
      fullName: 'تاجر دجلة',
      email: 'trader@dijla.test',
      phone: '+9647700000000',
      companyName: 'شركة دجلة',
      businessLocation: 'بغداد، الكرادة، شارع 62',
      password: '12345',
    })
    .expect(400)

  const missingPhoto = await request(app)
    .post('/api/trader-auth/register')
    .send({
      fullName: 'تاجر دجلة',
      email: 'trader@dijla.test',
      phone: '+9647700000000',
      companyName: 'شركة دجلة',
      businessLocation: 'بغداد، الكرادة، شارع 62',
      password: 'TraderPassword123!',
    })
    .expect(400)
  assert.equal(missingPhoto.body.error, 'BUSINESS_PHOTO_REQUIRED')

  const invalidPhoto = await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر دجلة')
    .field('email', 'trader@dijla.test')
    .field('phone', '+9647700000000')
    .field('companyName', 'شركة دجلة')
    .field('businessLocation', 'بغداد، الكرادة، شارع 62')
    .field('password', 'TraderPassword123!')
    .attach('businessPhoto', Buffer.from('not an image'), { filename: 'storefront.png', contentType: 'image/png' })
    .expect(400)
  assert.equal(invalidPhoto.body.error, 'UNSUPPORTED_BUSINESS_PHOTO')

  const registration = await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر دجلة')
    .field('email', 'trader@dijla.test')
    .field('phone', '+9647700000000')
    .field('companyName', 'شركة دجلة')
    .field('businessLocation', 'بغداد، الكرادة، شارع 62')
    .field('password', 'TraderPassword123!')
    .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
    .expect(201)
  assert.equal(registration.body.trader.reviewStatus, 'pending')
  assert.equal(registration.body.trader.businessLocation, 'بغداد، الكرادة، شارع 62')
  assert.equal(registration.body.trader.hasBusinessPhoto, true)
  const setCookies = registration.headers['set-cookie']
  assert.ok(setCookies)
  const cookie = (Array.isArray(setCookies) ? setCookies[0] : setCookies).split(';')[0]!
  await request(app)
    .get('/api/trader-auth/me')
    .set('Cookie', cookie)
    .expect(200)
  await request(app)
    .get('/api/trader-auth/business-photo')
    .set('Cookie', cookie)
    .expect(200)
    .expect('Content-Type', 'image/png')
  await request(app)
    .get(`/api/traders/${registration.body.trader.id}/business-photo`)
    .expect(401)
  const managerCookie = await setupAdministrator(app)
  await request(app)
    .get(`/api/traders/${registration.body.trader.id}/business-photo`)
    .set('Cookie', managerCookie)
    .expect(200)
    .expect('Content-Type', 'image/png')
  const updatedProfile = await request(app)
    .put('/api/trader-auth/business-profile')
    .set('Cookie', cookie)
    .field('businessLocation', 'بغداد، المنصور، شارع 14')
    .expect(200)
  assert.equal(updatedProfile.body.trader.businessLocation, 'بغداد، المنصور، شارع 14')
  assert.equal(updatedProfile.body.trader.hasBusinessPhoto, true)
  await request(app)
    .get('/api/auth/me')
    .set('Cookie', cookie)
    .expect(401)

  await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر آخر')
    .field('email', 'trader@dijla.test')
    .field('phone', '+9647700000001')
    .field('companyName', 'شركة أخرى')
    .field('businessLocation', 'بغداد، المنصور')
    .field('password', 'AnotherTrader123!')
    .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
    .expect(409)

  await request(app)
    .post('/api/trader-auth/logout')
    .set('Cookie', cookie)
    .expect(204)
  await request(app)
    .get('/api/trader-auth/me')
    .set('Cookie', cookie)
    .expect(401)

  await request(app)
    .post('/api/trader-auth/login')
    .send({ email: 'trader@dijla.test', password: 'TraderPassword123!' })
    .expect(200)
})

test('reviews traders after their first order, reports real data, and isolates support tickets', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const registerTrader = async (email: string, companyName: string) => {
    const response = await request(app)
      .post('/api/trader-auth/register')
      .field('fullName', 'تاجر دجلة')
      .field('email', email)
      .field('phone', '+9647700000000')
      .field('companyName', companyName)
      .field('businessLocation', 'بغداد، الكرادة')
      .field('password', 'TraderPassword123!')
      .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
      .expect(201)
    const cookies = response.headers['set-cookie']
    assert.ok(cookies)
    return {
      cookie: (Array.isArray(cookies) ? cookies[0] : cookies).split(';')[0]!,
      id: response.body.trader.id as string,
    }
  }
  const trader = await registerTrader('reviewable-trader@dijla.test', 'شركة قابلة للمراجعة')
  const otherTrader = await registerTrader('other-reviewable-trader@dijla.test', 'شركة أخرى')

  await request(app).get('/api/traders').expect(401)
  const pendingTraders = await request(app)
    .get('/api/traders')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(pendingTraders.body.traders[0].orderCount, 0)
  await request(app)
    .patch(`/api/traders/${trader.id}/review`)
    .set('Cookie', managerCookie)
    .send({ decision: 'approve' })
    .expect(409)

  const product = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      name: 'قميص قطني',
      category: 'ملابس',
      description: '',
      customsFeePerUnit: 100,
      wholesalePrice: 1500,
      minimumOrderQuantity: 5,
      variants: [{ color: 'أبيض', size: 'L', stock: 10 }],
    })
    .expect(201)
  const variantId = product.body.product.variants[0].id as string
  await request(app)
    .put(`/api/trader-auth/cart/items/${variantId}`)
    .set('Cookie', trader.cookie)
    .send({ quantity: 5 })
    .expect(200)
  const order = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', trader.cookie)
    .send({ deliveryMethod: 'company_pickup' })
    .expect(201)
  assert.equal(order.body.order.requiresTraderReview, true)
  const traderReview = await request(app)
    .get('/api/traders')
    .set('Cookie', managerCookie)
    .expect(200)
  const firstOrderTrader = traderReview.body.traders.find((item: { id: string }) => item.id === trader.id)
  assert.equal(firstOrderTrader.orderCount, 1)
  assert.equal(firstOrderTrader.firstOrderNumber, order.body.order.orderNumber)
  assert.equal(firstOrderTrader.hasBusinessPhoto, true)
  const reviewNotification = await request(app)
    .get('/api/notifications')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.ok(reviewNotification.body.notifications.some(
    (item: { messageAr: string }) => item.messageAr.includes(order.body.order.orderNumber),
  ))

  const approved = await request(app)
    .patch(`/api/traders/${trader.id}/review`)
    .set('Cookie', managerCookie)
    .send({ decision: 'approve' })
    .expect(200)
  assert.equal(approved.body.trader.reviewStatus, 'approved')
  assert.ok(approved.body.trader.reviewedAt)
  const traderProfile = await request(app)
    .get('/api/trader-auth/me')
    .set('Cookie', trader.cookie)
    .expect(200)
  assert.equal(traderProfile.body.trader.reviewStatus, 'approved')
  const clearedReviewFlag = await request(app)
    .get('/api/orders')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(clearedReviewFlag.body.orders.find(
    (item: { id: string }) => item.id === order.body.order.id,
  )?.requiresTraderReview, false)
  await request(app)
    .patch(`/api/traders/${trader.id}/review`)
    .set('Cookie', managerCookie)
    .send({ decision: 'approve' })
    .expect(200)

  const report = await request(app)
    .get('/api/reports/summary?rangeDays=30')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(report.body.report.orderCount, 1)
  assert.equal(report.body.report.totalSales, 8000)
  assert.equal(report.body.report.receivedAmount, 0)
  assert.equal(report.body.report.outstandingAmount, 8000)
  assert.equal(report.body.report.activeTraderCount, 1)
  assert.equal(report.body.report.totalStock, 5)
  assert.equal(report.body.report.topProducts[0].productName, 'قميص قطني')
  await request(app)
    .get('/api/reports/summary?rangeDays=365')
    .set('Cookie', managerCookie)
    .expect(400)

  const createdTicket = await request(app)
    .post('/api/trader-auth/support/tickets')
    .set('Cookie', trader.cookie)
    .send({ subject: 'مشكلة في الفاتورة', message: 'لا أستطيع تنزيل ملف الفاتورة من صفحة الطلب.' })
    .expect(201)
  const ticketId = createdTicket.body.ticket.id as string
  assert.equal(createdTicket.body.ticket.status, 'open')
  const isolatedTickets = await request(app)
    .get('/api/trader-auth/support/tickets')
    .set('Cookie', otherTrader.cookie)
    .expect(200)
  assert.equal(isolatedTickets.body.tickets.length, 0)
  await request(app)
    .post(`/api/trader-auth/support/tickets/${ticketId}/messages`)
    .set('Cookie', otherTrader.cookie)
    .send({ message: 'أحاول الوصول إلى طلب دعم شخص آخر.' })
    .expect(404)
  await request(app).get('/api/support/tickets').expect(401)
  const supportQueue = await request(app)
    .get('/api/support/tickets')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(supportQueue.body.tickets[0].messages.length, 1)
  const replied = await request(app)
    .patch(`/api/support/tickets/${ticketId}`)
    .set('Cookie', managerCookie)
    .send({ message: 'نتحقق من المشكلة وسنرسل لك تحديثًا بعد المراجعة.', status: 'in_progress' })
    .expect(200)
  assert.equal(replied.body.ticket.status, 'in_progress')
  assert.equal(replied.body.ticket.messages.length, 2)
  const traderReply = await request(app)
    .post(`/api/trader-auth/support/tickets/${ticketId}/messages`)
    .set('Cookie', trader.cookie)
    .send({ message: 'شكرًا، أرفقت تفاصيل إضافية للمشكلة.' })
    .expect(200)
  assert.equal(traderReply.body.ticket.status, 'open')
  const resolved = await request(app)
    .patch(`/api/support/tickets/${ticketId}`)
    .set('Cookie', managerCookie)
    .send({ message: 'تم إصلاح المشكلة؛ أعد المحاولة من صفحة طلباتك.', status: 'resolved' })
    .expect(200)
  assert.equal(resolved.body.ticket.status, 'resolved')
  assert.equal(resolved.body.ticket.messages.length, 4)
  await request(app)
    .post(`/api/trader-auth/support/tickets/${ticketId}/messages`)
    .set('Cookie', trader.cookie)
    .send({ message: 'وصلني الرد، شكرًا.' })
    .expect(409)

  const readOnlyRole = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({ name: 'مشاهد الدعم', description: '', permissions: ['support.view'] })
    .expect(201)
  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'مشاهد الدعم',
      email: 'support-viewer@dijla.test',
      jobTitle: 'مشاهد دعم',
      roleId: readOnlyRole.body.role.id,
      password: 'SupportViewer123!',
    })
    .expect(201)
  const viewerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'support-viewer@dijla.test', password: 'SupportViewer123!' })
    .expect(200)
  const viewerCookies = viewerLogin.headers['set-cookie']
  assert.ok(viewerCookies)
  const viewerCookie = (Array.isArray(viewerCookies) ? viewerCookies[0] : viewerCookies).split(';')[0]!
  await request(app).get('/api/support/tickets').set('Cookie', viewerCookie).expect(200)
  await request(app)
    .patch(`/api/support/tickets/${ticketId}`)
    .set('Cookie', viewerCookie)
    .send({ message: 'لا أملك صلاحية الرد.', status: 'in_progress' })
    .expect(403)
  await request(app).get('/api/traders').set('Cookie', viewerCookie).expect(403)
  await request(app).get('/api/reports/summary').set('Cookie', viewerCookie).expect(403)
})

test('rejects unauthenticated access, weak passwords, and cross-origin mutations', async () => {
  const app = createTestApp()

  await request(app).get('/api/staff').expect(401)
  await request(app)
    .post('/api/setup/administrator')
    .send({ fullName: 'Admin', email: 'admin@dijla.test', username: 'ali', password: 'short' })
    .expect(400)

  await request(app)
    .post('/api/setup/administrator')
    .set('Origin', 'https://attacker.example')
    .send({
      fullName: 'مدير دجلة',
      email: 'admin@dijla.test',
      username: 'ali',
      password: 'StrongPass123!',
    })
    .expect(403)
})

test('allows customizing default roles while protecting the general manager role and rejecting unknown permissions', async () => {
  const app = createTestApp()
  const cookie = await setupAdministrator(app)

  const updatedRole = await request(app)
    .put('/api/roles/accountant')
    .set('Cookie', cookie)
    .send({
      name: 'محاسب',
      description: 'عرض المالية وإدارة الدفعات',
      permissions: ['finance.view', 'finance.manage'],
    })
    .expect(200)
  assert.deepEqual(new Set(updatedRole.body.role.permissions), new Set(['finance.view', 'finance.manage']))

  await request(app)
    .post('/api/staff')
    .set('Cookie', cookie)
    .send({
      fullName: 'موظف الحسابات',
      email: 'accountant@dijla.test',
      jobTitle: 'محاسب',
      roleId: 'accountant',
      password: 'AccountantPass123!',
    })
    .expect(201)
  const accountantLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'accountant@dijla.test', password: 'AccountantPass123!' })
    .expect(200)
  const accountantCookies = accountantLogin.headers['set-cookie']
  assert.ok(accountantCookies)
  const accountantCookie = (Array.isArray(accountantCookies) ? accountantCookies[0] : accountantCookies).split(';')[0]!
  const accountantProfile = await request(app)
    .get('/api/auth/me')
    .set('Cookie', accountantCookie)
    .expect(200)
  assert.deepEqual(
    new Set(accountantProfile.body.user.permissions),
    new Set(['finance.view', 'finance.manage']),
  )

  await request(app)
    .put('/api/roles/general-manager')
    .set('Cookie', cookie)
    .send({
      name: 'مدير معدل',
      description: '',
      permissions: ['dashboard.view'],
    })
    .expect(400)

  const response: Response = await request(app)
    .post('/api/roles')
    .set('Cookie', cookie)
    .send({
      name: 'دور غير صالح',
      description: '',
      permissions: ['system.root'],
    })
    .expect(400)
  assert.equal(response.body.error, 'UNKNOWN_PERMISSION')
})

test('stores catalog products, protects inventory, and redacts data in product responses', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const productInput = {
    name: 'تيشيرت قطني',
    category: 'ملابس',
    description: 'قماش قطني',
    wholesalePrice: 12500,
    minimumOrderQuantity: 12,
    variants: [
      { color: 'أسود', size: 'L', stock: 10 },
      { color: 'أبيض', size: 'M', stock: 0 },
    ],
  }

  await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({ ...productInput, variants: [productInput.variants[0], productInput.variants[0]] })
    .expect(400)

  const created = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send(productInput)
    .expect(201)
  const productId = created.body.product.id as string
  const firstVariantId = created.body.product.variants[0].id as string
  assert.equal(created.body.product.totalStock, 10)

  await request(app)
    .post('/api/inventory/adjustments')
    .set('Cookie', managerCookie)
    .send({ variantId: firstVariantId, delta: -11, reason: 'جرد' })
    .expect(409)
  const unchanged = await request(app).get('/api/products').set('Cookie', managerCookie).expect(200)
  assert.equal(unchanged.body.products[0].variants[0].stock, 10)

  const adjustment = await request(app)
    .post('/api/inventory/adjustments')
    .set('Cookie', managerCookie)
    .send({ variantId: firstVariantId, delta: -3, reason: 'جرد مخزون' })
    .expect(201)
  assert.deepEqual(adjustment.body.adjustment, { stockBefore: 10, stockAfter: 7 })

  const role = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({ name: 'مدير منتجات', description: '', permissions: ['products.manage'] })
    .expect(201)
  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'مدير المنتجات',
      email: 'products@dijla.test',
      jobTitle: 'مدير منتجات',
      roleId: role.body.role.id,
      password: 'ProductsPassword123!',
    })
    .expect(201)
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'products@dijla.test', password: 'ProductsPassword123!' })
    .expect(200)
  const cookies = login.headers['set-cookie']
  assert.ok(cookies)
  const productManagerCookie = (Array.isArray(cookies) ? cookies[0] : cookies).split(';')[0]!

  await request(app)
    .post('/api/products')
    .set('Cookie', productManagerCookie)
    .send({ ...productInput, name: 'منتج بلا صلاحية مخزون', variants: [{ color: 'أزرق', size: 'S', stock: 1 }] })
    .expect(403)

  const limitedProduct = await request(app)
    .post('/api/products')
    .set('Cookie', productManagerCookie)
    .send({ ...productInput, name: 'منتج محدود الصلاحية', variants: [{ color: 'أزرق', size: 'S', stock: 0 }] })
    .expect(201)
  assert.equal(limitedProduct.body.product.wholesalePrice, null)
  assert.equal(limitedProduct.body.product.totalStock, null)
  assert.equal(limitedProduct.body.product.variants[0].stock, null)
  const limitedCatalog = await request(app)
    .get('/api/products')
    .set('Cookie', productManagerCookie)
    .expect(200)
  const limitedCatalogProduct = limitedCatalog.body.products.find(
    (product: { id: string }) => product.id === limitedProduct.body.product.id,
  )
  assert.equal(limitedCatalogProduct.wholesalePrice, null)
  assert.equal(limitedCatalogProduct.totalStock, null)
  assert.equal(limitedCatalogProduct.variants[0].stock, null)

  await request(app)
    .patch(`/api/products/${productId}`)
    .set('Cookie', productManagerCookie)
    .send({
      name: productInput.name,
      category: productInput.category,
      description: productInput.description,
      wholesalePrice: productInput.wholesalePrice,
      minimumOrderQuantity: productInput.minimumOrderQuantity,
    })
    .expect(200)
    .expect(({ body }) => {
      assert.equal(body.product.wholesalePrice, null)
      assert.equal(body.product.totalStock, null)
      assert.equal(body.product.variants[0].stock, null)
    })

  await request(app)
    .post('/api/inventory/adjustments')
    .set('Cookie', productManagerCookie)
    .send({ variantId: firstVariantId, delta: 1, reason: 'زيادة' })
    .expect(403)
})

test('uploads, serves, range-streams, and deletes product images and videos with access control', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const videoData = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02, 0x03, 0x04])
  const product = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .field('product', JSON.stringify({
      name: 'منتج متعدد الوسائط',
      category: 'اختبار',
      description: '',
      wholesalePrice: 1000,
      minimumOrderQuantity: 1,
      variants: [{ color: 'أسود', size: 'واحد', stock: 0 }],
    }))
    .attach('media', validBusinessPhoto, { filename: 'product.png', contentType: 'image/png' })
    .attach('media', videoData, { filename: 'product.webm', contentType: 'video/webm' })
    .expect(201)
  const productId = product.body.product.id as string
  const [image, video] = product.body.product.media as { id: string; kind: string }[]
  assert.equal(image.kind, 'image')
  assert.equal(video.kind, 'video')
  await request(app)
    .get(`/api/products/${productId}/media/${image.id}`)
    .expect(401)

  const imageResponse = await request(app)
    .get(`/api/products/${productId}/media/${image.id}`)
    .set('Cookie', managerCookie)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
      response.on('end', () => callback(null, Buffer.concat(chunks)))
      response.on('error', (error: Error) => callback(error, undefined))
    })
    .expect(200)
  assert.deepEqual(imageResponse.body, validBusinessPhoto)
  assert.equal(imageResponse.headers['content-type'], 'image/png')

  const videoResponse = await request(app)
    .get(`/api/products/${productId}/media/${video.id}`)
    .set('Cookie', managerCookie)
    .set('Range', 'bytes=1-3')
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
      response.on('end', () => callback(null, Buffer.concat(chunks)))
      response.on('error', (error: Error) => callback(error, undefined))
    })
    .expect(206)
  assert.deepEqual(videoResponse.body, videoData.subarray(1, 4))
  assert.equal(videoResponse.headers['content-range'], `bytes 1-3/${videoData.length}`)

  const traderRegistration = await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر الصور')
    .field('email', 'media-trader@dijla.test')
    .field('phone', '+9647700000000')
    .field('companyName', 'شركة الصور')
    .field('businessLocation', 'بغداد، الكرادة')
    .field('password', 'TraderPassword123!')
    .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
    .expect(201)
  const traderCookies = traderRegistration.headers['set-cookie']
  assert.ok(traderCookies)
  const traderCookie = (Array.isArray(traderCookies) ? traderCookies[0] : traderCookies).split(';')[0]!
  const traderMedia = await request(app)
    .get(`/api/trader-auth/catalog/${productId}/media/${image.id}`)
    .set('Cookie', traderCookie)
    .expect(200)
  assert.equal(traderMedia.headers['content-type'], 'image/png')

  await request(app)
    .delete(`/api/products/${productId}/media/${image.id}`)
    .set('Cookie', managerCookie)
    .expect(204)
  const remainingProduct = await request(app)
    .get('/api/products')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.deepEqual(
    remainingProduct.body.products.find((item: { id: string }) => item.id === productId).media.map(
      (item: { id: string }) => item.id,
    ),
    [video.id],
  )

  await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .field('product', JSON.stringify({
      name: 'ملف غير صالح',
      category: 'اختبار',
      description: '',
      wholesalePrice: 1000,
      minimumOrderQuantity: 1,
      variants: [{ color: 'أسود', size: 'واحد', stock: 0 }],
    }))
    .attach('media', Buffer.from('not an image'), { filename: 'invalid.png', contentType: 'image/png' })
    .expect(400, {
      error: 'INVALID_PRODUCT_MEDIA_TYPE',
      message: 'نوع الملف لا يطابق محتواه. استخدم JPG أو PNG أو WebP أو MP4 أو WebM.',
    })
})

test('keeps company pickup balances due at handover and includes product customs in the deposit split', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const product = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      name: 'عدة يدوية',
      category: 'أدوات',
      description: '',
      customsDetails: 'تخليص القطعة',
      customsFeePerUnit: 50,
      wholesalePrice: 1000,
      minimumOrderQuantity: 1,
      variants: [{ color: 'أحمر', size: 'قياسي', stock: 5 }],
    })
    .expect(201)
  const traderRegistration = await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر الاستلام')
    .field('email', 'pickup-trader@dijla.test')
    .field('phone', '+9647700000000')
    .field('companyName', 'شركة الاستلام')
    .field('businessLocation', 'بغداد، المنصور')
    .field('password', 'TraderPassword123!')
    .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
    .expect(201)
  const traderCookies = traderRegistration.headers['set-cookie']
  assert.ok(traderCookies)
  const traderCookie = (Array.isArray(traderCookies) ? traderCookies[0] : traderCookies).split(';')[0]!
  const variantId = product.body.product.variants[0].id as string
  await request(app)
    .put(`/api/trader-auth/cart/items/${variantId}`)
    .set('Cookie', traderCookie)
    .send({ quantity: 2 })
    .expect(200)
  const createdOrder = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', traderCookie)
    .send({ deliveryMethod: 'company_pickup' })
    .expect(201)
  const orderId = createdOrder.body.order.id as string
  assert.equal(createdOrder.body.order.subtotal, 2000)
  assert.equal(createdOrder.body.order.customsAmount, 100)
  assert.equal(createdOrder.body.order.totalAmount, 2100)
  assert.equal(createdOrder.body.order.upfrontAmount, 1470)
  assert.equal(createdOrder.body.order.balanceAmount, 630)

  await request(app)
    .post(`/api/orders/${orderId}/payments`)
    .set('Cookie', managerCookie)
    .send({ stage: 'upfront', method: 'cash' })
    .expect(200)
  await request(app)
    .patch(`/api/orders/${orderId}/delivery`)
    .set('Cookie', managerCookie)
    .send({ shippingCost: 1 })
    .expect(400, {
      error: 'PICKUP_CANNOT_HAVE_DELIVERY_FEE',
      message: 'لا تضاف أجور توصيل إلى طلب الاستلام من الشركة.',
    })
  await request(app)
    .patch(`/api/orders/${orderId}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'preparing' })
    .expect(200)
  await request(app)
    .post(`/api/orders/${orderId}/payments`)
    .set('Cookie', managerCookie)
    .send({ stage: 'balance', method: 'cash' })
    .expect(409)
  const ready = await request(app)
    .patch(`/api/orders/${orderId}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'ready_for_pickup', deliveryNotes: 'الاستلام من البوابة الرئيسية' })
    .expect(200)
  assert.equal(ready.body.updated, true)
  const pickupNotifications = await request(app).get('/api/notifications').set('Cookie', managerCookie).expect(200)
  assert.equal(pickupNotifications.body.notifications.length, 2)
  assert.match(pickupNotifications.body.notifications.find(
    (notification: { messageAr: string }) => /630/.test(notification.messageAr),
  )?.messageAr, /630/)
  await request(app)
    .post(`/api/orders/${orderId}/arrival`)
    .set('Cookie', managerCookie)
    .expect(409)
  await request(app)
    .patch(`/api/orders/${orderId}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'delivered' })
    .expect(409)
  await request(app)
    .post(`/api/orders/${orderId}/payments`)
    .set('Cookie', managerCookie)
    .send({ stage: 'balance', method: 'cash' })
    .expect(200)
  const completed = await request(app)
    .patch(`/api/orders/${orderId}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'delivered' })
    .expect(200)
  assert.equal(completed.body.updated, true)
  const orders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(orders.body.orders[0].deliveryStatus, 'delivered')
  assert.equal(orders.body.orders[0].status, 'completed')
  assert.equal(orders.body.orders[0].remainingAmount, 0)
})

test('publishes ready factories, quotes factory products, and snapshots per-piece shipping in orders', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const createdFactory = await request(app)
    .post('/api/factories')
    .set('Cookie', managerCookie)
    .send({ name: 'مصنع النخبة', location: 'بغداد', description: 'مصنع منتجات جاهزة.', specialties: 'ملابس', active: true })
    .expect(201)
  const factoryId = createdFactory.body.factory.id as string
  const createdProduct = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      factoryId,
      name: 'قميص مصنع النخبة',
      category: 'ملابس',
      description: 'قميص قطني للتجار.',
      customsDetails: 'تخليص',
      customsFeePerUnit: 50,
      shippingFeePerUnit: 100,
      wholesalePrice: 1000,
      minimumOrderQuantity: 2,
      variants: [{ color: 'أبيض', size: 'M', stock: 10 }],
    })
    .expect(201)
  const productId = createdProduct.body.product.id as string
  const variantId = createdProduct.body.product.variants[0].id as string
  const registration = await request(app)
    .post('/api/trader-auth/register')
    .field('fullName', 'تاجر المصنع')
    .field('email', 'factory-trader@dijla.test')
    .field('phone', '+9647700000000')
    .field('companyName', 'شركة المصنع')
    .field('businessLocation', 'بغداد، المنصور')
    .field('password', 'TraderPassword123!')
    .attach('businessPhoto', validBusinessPhoto, { filename: 'factory-trader.png', contentType: 'image/png' })
    .expect(201)
  const traderCookies = registration.headers['set-cookie']
  assert.ok(traderCookies)
  const traderCookie = (Array.isArray(traderCookies) ? traderCookies[0] : traderCookies).split(';')[0]!

  const factories = await request(app).get('/api/trader-auth/factories').set('Cookie', traderCookie).expect(200)
  assert.ok(factories.body.factories.some((factory: { id: string }) => factory.id === factoryId))
  const catalog = await request(app).get('/api/trader-auth/catalog').set('Cookie', traderCookie).expect(200)
  const offering = catalog.body.products.find((product: { id: string }) => product.id === productId)
  assert.equal(offering.factoryName, 'مصنع النخبة')
  assert.equal(offering.shippingFeePerUnit, 100)

  await request(app)
    .post(`/api/trader-auth/factories/${factoryId}/quotes`)
    .set('Cookie', traderCookie)
    .send({ productId, quantity: 1 })
    .expect(400, { error: 'MINIMUM_ORDER_NOT_MET', message: 'الكمية أقل من الحد الأدنى لهذا المنتج.' })
  const quote = await request(app)
    .post(`/api/trader-auth/factories/${factoryId}/quotes`)
    .set('Cookie', traderCookie)
    .send({ productId, quantity: 2 })
    .expect(201)
  assert.equal(quote.body.request.factoryName, 'مصنع النخبة')
  assert.equal(quote.body.request.productName, 'قميص مصنع النخبة')

  await request(app)
    .put(`/api/trader-auth/cart/items/${variantId}`)
    .set('Cookie', traderCookie)
    .send({ quantity: 2 })
    .expect(200)
  const order = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', traderCookie)
    .send({ deliveryMethod: 'company_pickup' })
    .expect(201)
  assert.equal(order.body.order.subtotal, 2000)
  assert.equal(order.body.order.customsAmount, 100)
  assert.equal(order.body.order.productShippingAmount, 200)
  assert.equal(order.body.order.totalAmount, 2300)
  assert.equal(order.body.order.upfrontAmount, 1610)
  assert.equal(order.body.order.items[0].shippingFeePerUnit, 100)

  await request(app)
    .patch(`/api/factories/${factoryId}`)
    .set('Cookie', managerCookie)
    .send({ name: 'مصنع النخبة', location: 'بغداد', description: 'مصنع منتجات جاهزة.', specialties: 'ملابس', active: false })
    .expect(200)
  const hiddenFactories = await request(app).get('/api/trader-auth/factories').set('Cookie', traderCookie).expect(200)
  assert.ok(!hiddenFactories.body.factories.some((factory: { id: string }) => factory.id === factoryId))
  const hiddenCatalog = await request(app).get('/api/trader-auth/catalog').set('Cookie', traderCookie).expect(200)
  assert.ok(!hiddenCatalog.body.products.some((product: { id: string }) => product.id === productId))
})

test('allows delivery-only staff to view orders and manage delivery without order permissions', async () => {
  const db = createDatabase(':memory:')
  databases.push(db)
  const app = createApp(db, {
    allowedOrigins: ['http://localhost:5173'],
    secureCookies: false,
  })
  const managerCookie = await setupAdministrator(app)
  const product = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      name: 'طلب لاختبار التوصيل',
      category: 'اختبار',
      description: '',
      wholesalePrice: 1000,
      minimumOrderQuantity: 1,
      variants: [{ color: 'أسود', size: 'قياسي', stock: 5 }],
    })
    .expect(201)
  const traderId = createTrader(db, {
    fullName: 'تاجر التوصيل',
    email: 'delivery-trader@dijla.test',
    phone: '+9647700000000',
    companyName: 'شركة التوصيل',
    businessLocation: 'بغداد، الكرادة',
    businessPhoto: validBusinessPhoto,
    businessPhotoMime: 'image/png',
    passwordHash: 'test-password-hash',
  })
  const { token } = createTraderSession(db, traderId, 8)
  const traderCookie = `dijla_trader_session=${token}`
  const variantId = product.body.product.variants[0].id as string
  await request(app)
    .put(`/api/trader-auth/cart/items/${variantId}`)
    .set('Cookie', traderCookie)
    .send({ quantity: 1 })
    .expect(200)
  const order = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', traderCookie)
    .send({ deliveryMethod: 'trader_company', deliveryAddress: 'بغداد، الكرادة، شارع ٤٢' })
    .expect(201)

  const deliveryRole = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({ name: 'مسؤول توصيل اختباري', description: '', permissions: ['delivery.manage'] })
    .expect(201)
  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'مسؤول التوصيل',
      email: 'delivery-manager@dijla.test',
      jobTitle: 'مسؤول توصيل',
      roleId: deliveryRole.body.role.id,
      password: 'DeliveryManager123!',
    })
    .expect(201)
  const deliveryLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'delivery-manager@dijla.test', password: 'DeliveryManager123!' })
    .expect(200)
  const deliveryCookies = deliveryLogin.headers['set-cookie']
  assert.ok(deliveryCookies)
  const deliveryCookie = (Array.isArray(deliveryCookies) ? deliveryCookies[0] : deliveryCookies).split(';')[0]!

  const listedOrders = await request(app)
    .get('/api/orders')
    .set('Cookie', deliveryCookie)
    .expect(200)
  assert.equal(listedOrders.body.orders[0].id, order.body.order.id)
  assert.equal(listedOrders.body.orders[0].deliveryStatus, 'pending')
  assert.equal(listedOrders.body.orders[0].traderName, null)

  await request(app)
    .patch(`/api/orders/${order.body.order.id}/delivery`)
    .set('Cookie', deliveryCookie)
    .send({ status: 'preparing' })
    .expect(200)
  const updatedOrders = await request(app)
    .get('/api/orders')
    .set('Cookie', deliveryCookie)
    .expect(200)
  assert.equal(updatedOrders.body.orders[0].deliveryStatus, 'preparing')
})

test('isolates private-label requests and enforces quote acceptance and production stages', async () => {
  const app = createTestApp()
  const managerCookie = await setupAdministrator(app)
  const registerTrader = async (email: string, companyName: string) => {
    const response = await request(app)
      .post('/api/trader-auth/register')
      .field('fullName', 'تاجر التصنيع')
      .field('email', email)
      .field('phone', '+9647700000000')
      .field('companyName', companyName)
      .field('businessLocation', 'بغداد، الكرادة')
      .field('password', 'TraderPassword123!')
      .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
      .expect(201)
    const cookies = response.headers['set-cookie']
    assert.ok(cookies)
    return (Array.isArray(cookies) ? cookies[0] : cookies).split(';')[0]!
  }
  const traderCookie = await registerTrader('manufacturing-trader@dijla.test', 'شركة التصنيع')
  const otherTraderCookie = await registerTrader('other-manufacturing-trader@dijla.test', 'شركة أخرى')

  await request(app)
    .post('/api/trader-auth/manufacturing/requests')
    .set('Cookie', traderCookie)
    .send({
      productName: 'قميص عمل',
      productType: 'ملابس',
      brandMode: 'private_brand',
      brandName: '',
      quantity: 300,
      specifications: 'قماش قطني ومقاسات متعددة مع تطريز الشعار.',
    })
    .expect(400)

  const submitted = await request(app)
    .post('/api/trader-auth/manufacturing/requests')
    .set('Cookie', traderCookie)
    .send({
      productName: 'قميص عمل',
      productType: 'ملابس',
      brandMode: 'private_brand',
      brandName: 'رافدين ستايل',
      quantity: 300,
      specifications: 'قماش قطني ومقاسات متعددة مع تطريز الشعار.',
      traderNotes: 'أحتاج عينة قبل بدء الإنتاج.',
    })
    .expect(201)
  const requestId = submitted.body.request.id as string
  assert.match(submitted.body.request.requestNumber, /^MFG-/)
  assert.equal(submitted.body.request.brandName, 'رافدين ستايل')
  assert.equal(submitted.body.request.status, 'submitted')
  assert.equal(submitted.body.request.staffNotes, undefined)
  const manufacturingNotifications = await request(app)
    .get('/api/notifications')
    .set('Cookie', managerCookie)
    .expect(200)
  const manufacturingNotification = manufacturingNotifications.body.notifications.find(
    (notification: { kind: string; manufacturingRequestId: string }) =>
      notification.kind === 'manufacturing' && notification.manufacturingRequestId === requestId,
  )
  assert.ok(manufacturingNotification)
  assert.match(manufacturingNotification.messageAr, /شركة التصنيع/)
  await request(app)
    .patch(`/api/notifications/${manufacturingNotification.id}/read`)
    .set('Cookie', managerCookie)
    .expect(204)

  await request(app)
    .get('/api/manufacturing/requests')
    .set('Cookie', traderCookie)
    .expect(401)
  const ownRequests = await request(app)
    .get('/api/trader-auth/manufacturing/requests')
    .set('Cookie', traderCookie)
    .expect(200)
  assert.equal(ownRequests.body.requests.length, 1)
  assert.equal(ownRequests.body.requests[0].staffNotes, undefined)
  const staffRequests = await request(app)
    .get('/api/manufacturing/requests')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(staffRequests.body.requests[0].traderId, submitted.body.request.traderId)

  await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({
      status: 'quoted',
      quoteTotal: 4_500_000,
      quoteLeadTimeDays: 45,
      quoteNotes: 'السعر يشمل التطريز والتغليف.',
    })
    .expect(409)
  await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({ status: 'reviewing', staffNotes: 'تم التحقق من تفاصيل الطلب.' })
    .expect(200)
  const quoted = await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({
      status: 'quoted',
      quoteTotal: 4_500_000,
      quoteLeadTimeDays: 45,
      quoteNotes: 'السعر يشمل التطريز والتغليف.',
    })
    .expect(200)
  assert.equal(quoted.body.request.status, 'quoted')
  assert.equal(quoted.body.request.quoteTotal, 4_500_000)
  assert.equal(quoted.body.request.staffNotes, 'تم التحقق من تفاصيل الطلب.')
  const traderQuote = await request(app)
    .get('/api/trader-auth/manufacturing/requests')
    .set('Cookie', traderCookie)
    .expect(200)
  assert.equal(traderQuote.body.requests[0].quoteLeadTimeDays, 45)
  assert.equal(traderQuote.body.requests[0].staffNotes, undefined)
  await request(app)
    .patch(`/api/trader-auth/manufacturing/requests/${requestId}/decision`)
    .set('Cookie', otherTraderCookie)
    .send({ decision: 'accept' })
    .expect(404)

  const accepted = await request(app)
    .patch(`/api/trader-auth/manufacturing/requests/${requestId}/decision`)
    .set('Cookie', traderCookie)
    .send({ decision: 'accept' })
    .expect(200)
  assert.equal(accepted.body.request.status, 'accepted')
  const readOnlyRole = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({ name: 'مشاهد التصنيع', description: '', permissions: ['manufacturing.view'] })
    .expect(201)
  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'مشاهد التصنيع',
      email: 'manufacturing-viewer@dijla.test',
      jobTitle: 'متابع تصنيع',
      roleId: readOnlyRole.body.role.id,
      password: 'ManufacturingViewer123!',
    })
    .expect(201)
  const viewerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'manufacturing-viewer@dijla.test', password: 'ManufacturingViewer123!' })
    .expect(200)
  const viewerCookies = viewerLogin.headers['set-cookie']
  assert.ok(viewerCookies)
  const viewerCookie = (Array.isArray(viewerCookies) ? viewerCookies[0] : viewerCookies).split(';')[0]!
  await request(app)
    .get('/api/manufacturing/requests')
    .set('Cookie', viewerCookie)
    .expect(200)
  await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', viewerCookie)
    .send({ status: 'in_production' })
    .expect(403)

  await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({ status: 'in_production' })
    .expect(200)
  await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({ status: 'ready' })
    .expect(200)
  const completed = await request(app)
    .patch(`/api/manufacturing/requests/${requestId}`)
    .set('Cookie', managerCookie)
    .send({ status: 'completed' })
    .expect(200)
  assert.equal(completed.body.request.status, 'completed')
  assert.ok(completed.body.request.completedAt)
})

test('isolates carts and orders for two hundred traders placing purchases concurrently', async () => {
  const db = createDatabase(':memory:')
  databases.push(db)
  const app = createApp(db, {
    allowedOrigins: ['http://localhost:5173'],
    secureCookies: false,
  })
  const managerCookie = await setupAdministrator(app)
  const createdProduct = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      name: 'بضاعة اختبار التجار',
      category: 'اختبار',
      description: '',
      wholesalePrice: 3000,
      minimumOrderQuantity: 10,
      variants: [{ color: 'أزرق', size: 'قياسي', stock: 2000 }],
    })
    .expect(201)
  const variantId = createdProduct.body.product.variants[0].id as string
  const traders = Array.from({ length: 200 }, (_, index) => {
    const id = createTrader(db, {
      fullName: `تاجر اختبار ${index + 1}`,
      email: `concurrent-trader-${index + 1}@dijla.test`,
      phone: `+96477000000${String(index).padStart(2, '0')}`,
      companyName: `شركة اختبار ${index + 1}`,
      businessLocation: 'بغداد، الكرادة',
      businessPhoto: validBusinessPhoto,
      businessPhotoMime: 'image/png',
      passwordHash: 'test-password-hash',
    })
    const { token } = createTraderSession(db, id, 8)
    return { cookie: `dijla_trader_session=${token}`, id }
  })

  await Promise.all(traders.map(({ cookie }) => request(app)
    .put(`/api/trader-auth/cart/items/${variantId}`)
    .set('Cookie', cookie)
    .send({ quantity: 10 })
    .expect(200)))

  for (const trader of traders) {
    const cart = await request(app)
      .get('/api/trader-auth/cart')
      .set('Cookie', trader.cookie)
      .expect(200)
    assert.equal(cart.body.items.length, 1)
    assert.equal(cart.body.items[0].quantity, 10)
  }

  const orders = await Promise.all(traders.map(({ cookie }) => request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', cookie)
    .send({ deliveryMethod: 'company_pickup' })
    .expect(201)))
  for (const [index, trader] of traders.entries()) {
    const traderOrders = await request(app)
      .get('/api/trader-auth/orders')
      .set('Cookie', trader.cookie)
      .expect(200)
    assert.equal(traderOrders.body.orders.length, 1)
    assert.equal(traderOrders.body.orders[0].id, orders[index]!.body.order.id)
    assert.equal(traderOrders.body.orders[0].traderId, trader.id)
    const cart = await request(app)
      .get('/api/trader-auth/cart')
      .set('Cookie', trader.cookie)
      .expect(200)
    assert.equal(cart.body.items.length, 0)
  }

  const remainingProduct = await request(app)
    .get('/api/products')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(remainingProduct.body.products[0].variants[0].stock, 0)
  const staffOrders = await request(app)
    .get('/api/orders')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(staffOrders.body.orders.length, 200)
  assert.equal(new Set(staffOrders.body.orders.map((order: { traderId: string }) => order.traderId)).size, 200)
})

test('lets pending traders submit MOQ-valid orders and atomically reserves inventory', async () => {
  const db = createDatabase(':memory:')
  databases.push(db)
  const app = createApp(db, {
    allowedOrigins: ['http://localhost:5173'],
    secureCookies: false,
  })
  await request(app).get('/api/trader-auth/catalog').expect(401)
  await request(app).get('/api/trader-auth/cart').expect(401)
  await request(app).get('/api/trader-auth/orders').expect(401)
  await request(app).get('/api/orders').expect(401)
  const managerCookie = await setupAdministrator(app)
  const createdProduct = await request(app)
    .post('/api/products')
    .set('Cookie', managerCookie)
    .send({
      name: 'مناشف قطنية',
      category: 'منزلية',
      description: '',
      customsDetails: 'رسوم تخليص لكل قطعة',
      customsFeePerUnit: 100,
      wholesalePrice: 2500,
      minimumOrderQuantity: 10,
      variants: [
        { color: 'أبيض', size: 'كبير', stock: 20 },
        { color: 'رمادي', size: 'وسط', stock: 10 },
      ],
    })
    .expect(201)
  const [firstVariant, secondVariant] = createdProduct.body.product.variants as { id: string }[]

  const registerTrader = async (email: string, companyName: string) => {
    const response = await request(app)
      .post('/api/trader-auth/register')
      .field('fullName', 'تاجر قيد المراجعة')
      .field('email', email)
      .field('phone', '+9647700000000')
      .field('companyName', companyName)
      .field('businessLocation', 'بغداد، الكرادة')
      .field('password', 'TraderPassword123!')
      .attach('businessPhoto', validBusinessPhoto, { filename: 'storefront.png', contentType: 'image/png' })
      .expect(201)
    const cookies = response.headers['set-cookie']
    assert.ok(cookies)
    return {
      cookie: (Array.isArray(cookies) ? cookies[0] : cookies).split(';')[0]!,
      trader: response.body.trader as { id: string; reviewStatus: string },
    }
  }

  const firstTrader = await registerTrader('first-trader@dijla.test', 'شركة التاجر الأول')
  const secondTrader = await registerTrader('second-trader@dijla.test', 'شركة التاجر الثاني')
  assert.equal(firstTrader.trader.reviewStatus, 'pending')

  await request(app)
    .get('/api/trader-auth/catalog')
    .set('Cookie', firstTrader.cookie)
    .expect(200)
    .expect(({ body }) => {
      assert.equal(body.products[0].wholesalePrice, 2500)
      assert.equal(body.products[0].customsFeePerUnit, 100)
      assert.equal(body.products[0].variants[0].stock, 20)
    })

  await request(app)
    .put(`/api/trader-auth/cart/items/${firstVariant.id}`)
    .set('Cookie', firstTrader.cookie)
    .send({ quantity: 4 })
    .expect(200)
  await request(app)
    .put(`/api/trader-auth/cart/items/${secondVariant.id}`)
    .set('Cookie', firstTrader.cookie)
    .send({ quantity: 5 })
    .expect(200)
  await request(app)
    .put(`/api/trader-auth/cart/items/${firstVariant.id}`)
    .set('Cookie', secondTrader.cookie)
    .send({ quantity: 16 })
    .expect(200)

  await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', firstTrader.cookie)
    .send({ deliveryMethod: 'trader_company', deliveryAddress: 'بغداد، الكرادة، شارع ٤٢' })
    .expect(400, {
      error: 'MINIMUM_ORDER_NOT_MET',
      message: 'لم يصل أحد المنتجات إلى الحد الأدنى للطلب.',
    })
  const retainedCart = await request(app)
    .get('/api/trader-auth/cart')
    .set('Cookie', firstTrader.cookie)
    .expect(200)
  assert.equal(retainedCart.body.items.length, 2)

  await request(app)
    .put(`/api/trader-auth/cart/items/${firstVariant.id}`)
    .set('Cookie', firstTrader.cookie)
    .send({ quantity: 5 })
    .expect(200)
  const submitted = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', firstTrader.cookie)
    .send({ deliveryMethod: 'trader_company', deliveryAddress: 'بغداد، الكرادة، شارع ٤٢' })
    .expect(201)
  assert.equal(submitted.body.order.requiresTraderReview, true)
  assert.equal(submitted.body.order.deliveryMethod, 'trader_company')
  assert.equal(submitted.body.order.deliveryAddress, 'بغداد، الكرادة، شارع ٤٢')
  assert.equal(submitted.body.order.subtotal, 25000)
  assert.equal(submitted.body.order.customsAmount, 1000)
  assert.equal(submitted.body.order.totalAmount, 26000)
  assert.equal(submitted.body.order.upfrontPercent, 70)
  assert.equal(submitted.body.order.deferredPercent, 30)
  assert.equal(submitted.body.order.upfrontAmount, 18200)
  assert.equal(submitted.body.order.balanceAmount, 7800)
  assert.equal(submitted.body.order.remainingAmount, 26000)
  assert.equal(submitted.body.order.items.reduce(
    (total: number, item: { quantity: number }) => total + item.quantity,
    0,
  ), 10)

  await request(app)
    .patch(`/api/products/${createdProduct.body.product.id}`)
    .set('Cookie', managerCookie)
    .send({
      name: 'مناشف قطنية',
      category: 'منزلية',
      description: '',
      customsDetails: 'رسوم محدثة',
      customsFeePerUnit: 200,
      wholesalePrice: 2500,
      minimumOrderQuantity: 10,
    })
    .expect(200)
  const snapshottedOrder = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(snapshottedOrder.body.orders[0].items[0].customsFeePerUnit, 100)
  assert.equal(snapshottedOrder.body.orders[0].items[0].customsDetails, 'رسوم تخليص لكل قطعة')

  const staleCartSubmit = await request(app)
    .post('/api/trader-auth/orders')
    .set('Cookie', secondTrader.cookie)
    .send({ deliveryMethod: 'company_pickup' })
    .expect(409)
  assert.equal(staleCartSubmit.body.error, 'INSUFFICIENT_STOCK')
  const secondTraderOrders = await request(app)
    .get('/api/trader-auth/orders')
    .set('Cookie', secondTrader.cookie)
    .expect(200)
  assert.equal(secondTraderOrders.body.orders.length, 0)
  const emptyFirstCart = await request(app)
    .get('/api/trader-auth/cart')
    .set('Cookie', firstTrader.cookie)
    .expect(200)
  assert.equal(emptyFirstCart.body.items.length, 0)

  const staffOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(staffOrders.body.orders[0].orderNumber, submitted.body.order.orderNumber)
  assert.equal(staffOrders.body.orders[0].requiresTraderReview, true)
  assert.equal(staffOrders.body.orders[0].email, 'first-trader@dijla.test')
  assert.equal(staffOrders.body.orders[0].companyName, 'شركة التاجر الأول')
  assert.equal(staffOrders.body.orders[0].businessLocation, 'بغداد، الكرادة')
  assert.equal(staffOrders.body.orders[0].hasBusinessPhoto, true)

  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .send({ stage: 'balance', method: 'cash' })
    .expect(401)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', managerCookie)
    .send({ stage: 'balance', method: 'cash' })
    .expect(409, {
      error: 'BALANCE_NOT_DUE',
      message: 'لا يمكن تسجيل الرصيد قبل وصول شحنة التوصيل أو جاهزية الطلب للاستلام من الشركة.',
    })
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/arrival`)
    .set('Cookie', managerCookie)
    .expect(409, {
      error: 'ORDER_NOT_IN_TRANSIT',
      message: 'لا يمكن تسجيل وصول هذا الطلب إلى العراق.',
    })

  const changedTerms = await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 40 })
    .expect(200)
  assert.equal(changedTerms.body.deferredPercent, 40)
  const changedTermsOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(changedTermsOrders.body.orders[0].upfrontPercent, 60)
  assert.equal(changedTermsOrders.body.orders[0].upfrontAmount, 15600)
  assert.equal(changedTermsOrders.body.orders[0].balanceAmount, 10400)
  const traderWithUpdatedTerms = await request(app)
    .get('/api/trader-auth/me')
    .set('Cookie', firstTrader.cookie)
    .expect(200)
  assert.equal(traderWithUpdatedTerms.body.trader.deferredPercent, 40)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 0 })
    .expect(200)
  const fullUpfrontOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(fullUpfrontOrders.body.orders[0].upfrontAmount, 26000)
  assert.equal(fullUpfrontOrders.body.orders[0].balanceAmount, 0)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 100 })
    .expect(200)
  const fullDeferredOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(fullDeferredOrders.body.orders[0].upfrontAmount, 0)
  assert.equal(fullDeferredOrders.body.orders[0].balanceAmount, 26000)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 101 })
    .expect(400)
  const resetTerms = await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 30 })
    .expect(200)
  assert.equal(resetTerms.body.deferredPercent, 30)
  const resetTermsOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(resetTermsOrders.body.orders[0].upfrontAmount, 18200)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'preparing' })
    .expect(200)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', managerCookie)
    .send({
      status: 'in_transit',
      deliveryAddress: 'بغداد، الكرادة، شارع ٤٢',
      shippingCost: 1200,
    })
    .expect(409, {
      error: 'UPFRONT_PAYMENT_REQUIRED',
      message: 'سجل الدفعة الأولى قبل إرسال الطلب أو تجهيزه للاستلام.',
    })

  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'محاسب دجلة',
      email: 'accountant@dijla.test',
      jobTitle: 'محاسب',
      roleId: 'accountant',
      password: 'AccountantPass123!',
    })
    .expect(201)
  const accountantLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'accountant@dijla.test', password: 'AccountantPass123!' })
    .expect(200)
  const accountantCookies = accountantLogin.headers['set-cookie']
  assert.ok(accountantCookies)
  const accountantCookie = (Array.isArray(accountantCookies) ? accountantCookies[0] : accountantCookies).split(';')[0]!
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', accountantCookie)
    .send({ deferredPercent: 20 })
    .expect(403)

  const initialPayment = await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', accountantCookie)
    .send({ stage: 'upfront', method: 'cash', reference: 'RCPT<&"' })
    .expect(200)
  assert.equal(initialPayment.body.orderId, submitted.body.order.id)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', accountantCookie)
    .send({ stage: 'upfront', method: 'cash' })
    .expect(409)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', managerCookie)
    .send({ deferredPercent: 20 })
    .expect(409)

  const dispatched = await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', managerCookie)
    .send({
      status: 'in_transit',
      deliveryAddress: 'بغداد، الكرادة، شارع ٤٢',
      carrier: 'ناقل دجلة',
      trackingNumber: 'TRK-42',
      shippingCost: 1200,
    })
    .expect(200)
  assert.equal(dispatched.body.updated, true)
  const arrived = await request(app)
    .post(`/api/orders/${submitted.body.order.id}/arrival`)
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(arrived.body.orderId, submitted.body.order.id)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/arrival`)
    .set('Cookie', managerCookie)
    .expect(409, {
      error: 'ORDER_ALREADY_ARRIVED',
      message: 'تم تسجيل وصول الطلب مسبقًا.',
    })
  const notifications = await request(app)
    .get('/api/notifications')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.equal(notifications.body.notifications.length, 2)
  const arrivalNotification = notifications.body.notifications.find(
    (notification: { messageAr: string }) => /9,000/.test(notification.messageAr),
  )
  assert.ok(arrivalNotification)
  await request(app)
    .patch(`/api/notifications/${arrivalNotification.id}/read`)
    .set('Cookie', managerCookie)
    .expect(204)
  const readNotifications = await request(app)
    .get('/api/notifications')
    .set('Cookie', managerCookie)
    .expect(200)
  assert.ok(readNotifications.body.notifications.find(
    (notification: { id: string }) => notification.id === arrivalNotification.id,
  )?.readAt)

  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'delivered' })
    .expect(409, {
      error: 'BALANCE_PAYMENT_REQUIRED',
      message: 'سجل المبلغ المتبقي قبل تأكيد التسليم.',
    })
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', accountantCookie)
    .send({ status: 'delivered' })
    .expect(403)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', accountantCookie)
    .send({ stage: 'balance', method: 'bank_transfer', reference: 'BANK-77' })
    .expect(200)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', accountantCookie)
    .send({ stage: 'balance', method: 'cash' })
    .expect(409)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/delivery`)
    .set('Cookie', managerCookie)
    .send({ status: 'delivered' })
    .expect(200)

  const paidOrders = await request(app).get('/api/orders').set('Cookie', managerCookie).expect(200)
  assert.equal(paidOrders.body.orders[0].amountReceived, 27200)
  assert.equal(paidOrders.body.orders[0].remainingAmount, 0)
  assert.equal(paidOrders.body.orders[0].upfrontPaid, true)
  assert.equal(paidOrders.body.orders[0].balancePaid, true)
  assert.equal(paidOrders.body.orders[0].payments.length, 2)
  const accountantOrders = await request(app).get('/api/orders').set('Cookie', accountantCookie).expect(200)
  assert.equal(accountantOrders.body.orders[0].amountReceived, 27200)
  assert.equal(accountantOrders.body.orders[0].companyName, null)

  const traderOrdersAfterPayments = await request(app)
    .get('/api/trader-auth/orders')
    .set('Cookie', firstTrader.cookie)
    .expect(200)
  assert.equal(traderOrdersAfterPayments.body.orders[0].amountReceived, 27200)
  assert.equal(traderOrdersAfterPayments.body.orders[0].remainingAmount, 0)
  assert.equal(traderOrdersAfterPayments.body.orders[0].payments.length, 2)

  const invoiceResponse = await request(app)
    .get(`/api/orders/${submitted.body.order.id}/invoice.xlsx`)
    .set('Cookie', managerCookie)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
      response.on('end', () => callback(null, Buffer.concat(chunks)))
      response.on('error', (error: Error) => callback(error, undefined))
    })
    .expect(200)
    .expect('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  assert.ok(Buffer.isBuffer(invoiceResponse.body))
  assert.equal(invoiceResponse.body.subarray(0, 2).toString(), 'PK')
  const invoiceFiles = unzipSync(invoiceResponse.body)
  const invoiceSheet = strFromU8(invoiceFiles['xl/worksheets/sheet1.xml']!)
  assert.ok(invoiceSheet.includes(submitted.body.order.orderNumber))
  assert.ok(invoiceSheet.includes('<v>18200</v>'))
  assert.ok(invoiceSheet.includes('<v>9000</v>'))
  assert.ok(invoiceSheet.includes('رسوم تخليص لكل قطعة'))
  assert.ok(invoiceSheet.includes('<v>1200</v>'))
  assert.ok(invoiceSheet.includes('RCPT&lt;&amp;&quot;'))

  const traderInvoice = await request(app)
    .get(`/api/trader-auth/orders/${submitted.body.order.id}/invoice.xlsx`)
    .set('Cookie', firstTrader.cookie)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
      response.on('end', () => callback(null, Buffer.concat(chunks)))
      response.on('error', (error: Error) => callback(error, undefined))
    })
    .expect(200)
  assert.ok(Buffer.isBuffer(traderInvoice.body))
  const accountantInvoice = await request(app)
    .get(`/api/orders/${submitted.body.order.id}/invoice.xlsx`)
    .set('Cookie', accountantCookie)
    .buffer(true)
    .parse((response, callback) => {
      const chunks: Buffer[] = []
      response.on('data', (chunk: Buffer | string) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
      response.on('end', () => callback(null, Buffer.concat(chunks)))
      response.on('error', (error: Error) => callback(error, undefined))
    })
    .expect(200)
  const accountantInvoiceSheet = strFromU8(unzipSync(accountantInvoice.body)['xl/worksheets/sheet1.xml']!)
  assert.ok(!accountantInvoiceSheet.includes('شركة التاجر الأول'))
  await request(app)
    .get(`/api/trader-auth/orders/${submitted.body.order.id}/invoice.xlsx`)
    .set('Cookie', secondTrader.cookie)
    .expect(404)

  const limitedRole = await request(app)
    .post('/api/roles')
    .set('Cookie', managerCookie)
    .send({ name: 'مشاهد الطلبات', description: '', permissions: ['orders.view'] })
    .expect(201)
  await request(app)
    .post('/api/staff')
    .set('Cookie', managerCookie)
    .send({
      fullName: 'موظف الطلبات',
      email: 'orders-viewer@dijla.test',
      jobTitle: 'موظف متابعة',
      roleId: limitedRole.body.role.id,
      password: 'OrdersViewerPass123!',
    })
    .expect(201)
  const limitedLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'orders-viewer@dijla.test', password: 'OrdersViewerPass123!' })
    .expect(200)
  const limitedCookies = limitedLogin.headers['set-cookie']
  assert.ok(limitedCookies)
  const limitedCookie = (Array.isArray(limitedCookies) ? limitedCookies[0] : limitedCookies).split(';')[0]!
  const redactedOrders = await request(app).get('/api/orders').set('Cookie', limitedCookie).expect(200)
  assert.equal(redactedOrders.body.orders[0].subtotal, null)
  assert.equal(redactedOrders.body.orders[0].upfrontAmount, null)
  assert.equal(redactedOrders.body.orders[0].balanceAmount, null)
  assert.equal(redactedOrders.body.orders[0].amountReceived, null)
  assert.equal(redactedOrders.body.orders[0].remainingAmount, null)
  assert.deepEqual(redactedOrders.body.orders[0].payments, [])
  assert.equal(redactedOrders.body.orders[0].email, null)
  assert.equal(redactedOrders.body.orders[0].traderId, null)
  assert.equal(redactedOrders.body.orders[0].traderName, null)
  assert.equal(redactedOrders.body.orders[0].companyName, null)
  assert.equal(redactedOrders.body.orders[0].businessLocation, null)
  assert.equal(redactedOrders.body.orders[0].hasBusinessPhoto, false)
  assert.equal(redactedOrders.body.orders[0].requiresTraderReview, false)
  assert.equal(redactedOrders.body.orders[0].items[0].unitPrice, null)
  await request(app)
    .get(`/api/traders/${firstTrader.trader.id}/business-photo`)
    .set('Cookie', limitedCookie)
    .expect(403)
  await request(app)
    .get(`/api/orders/${submitted.body.order.id}/invoice.xlsx`)
    .set('Cookie', limitedCookie)
    .expect(403)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/payments`)
    .set('Cookie', limitedCookie)
    .send({ stage: 'upfront', method: 'cash' })
    .expect(403)
  await request(app)
    .patch(`/api/orders/${submitted.body.order.id}/payment-terms`)
    .set('Cookie', limitedCookie)
    .send({ deferredPercent: 50 })
    .expect(403)
  await request(app)
    .post(`/api/orders/${submitted.body.order.id}/arrival`)
    .set('Cookie', limitedCookie)
    .expect(403)

  const remainingStock = await request(app).get('/api/products').set('Cookie', managerCookie).expect(200)
  assert.equal(remainingStock.body.products[0].variants[0].stock, 15)
  assert.equal(remainingStock.body.products[0].variants[1].stock, 5)
  const movementCount = db.prepare('SELECT COUNT(*) AS count FROM order_inventory_movements').get() as { count: number }
  assert.equal(movementCount.count, 2)
})
