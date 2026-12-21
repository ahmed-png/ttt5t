import assert from 'node:assert/strict'
import test from 'node:test'
import { strFromU8, unzipSync } from 'fflate'
import { demoRequest } from './api'
import { getDemoInvoice, getDemoProductMediaUrl } from './commerce'
import { createDemoUser, setDemoUser } from './session'

test('demo manager profile is updated in memory and unsupported requests fail', () => {
  setDemoUser(createDemoUser())
  const result = demoRequest('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ fullName: 'مدير تجريبي', username: 'demo2', email: 'demo2@example.test' }),
  }) as { user: { fullName: string; roleId: string } }
  assert.equal(result.user.fullName, 'مدير تجريبي')
  assert.equal(result.user.roleId, 'general-manager')
  assert.throws(() => demoRequest('/api/auth/password', { method: 'PATCH', body: '{}' }))
  assert.throws(() => demoRequest('/api/unknown'))
})

test('demo product changes update stock reports without a server', () => {
  const before = demoRequest('/api/reports/summary?rangeDays=30') as { report: { totalStock: number } }
  const form = new FormData()
  form.set('product', JSON.stringify({
    name: 'منتج تجريبي', category: 'اختبار', description: '', customsDetails: '',
    wholesalePrice: 1000, minimumOrderQuantity: 1, customsFeePerUnit: 0,
    variants: [{ color: 'أبيض', size: 'M', stock: 5 }],
  }))
  demoRequest('/api/products', { method: 'POST', body: form })
  const products = demoRequest('/api/products') as { products: { name: string; totalStock: number }[] }
  assert.ok(products.products.some((product) => product.name === 'منتج تجريبي' && product.totalStock === 5))
  const after = demoRequest('/api/reports/summary?rangeDays=30') as { report: { totalStock: number } }
  assert.equal(after.report.totalStock, before.report.totalStock + 5)
})

test('demo trader approval updates both traders and orders', () => {
  demoRequest('/api/traders/demo-trader-1/review', { method: 'PATCH', body: JSON.stringify({ decision: 'approve' }) })
  const traders = demoRequest('/api/traders') as { traders: { id: string; reviewStatus: string }[] }
  const orders = demoRequest('/api/orders') as { orders: { traderId: string; requiresTraderReview: boolean }[] }
  assert.equal(traders.traders.find((trader) => trader.id === 'demo-trader-1')?.reviewStatus, 'approved')
  assert.equal(orders.orders.find((order) => order.traderId === 'demo-trader-1')?.requiresTraderReview, false)
})

test('demo product media and invoice are generated locally', async () => {
  const image = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64'))
  const form = new FormData()
  form.set('product', JSON.stringify({
    name: 'منتج بصورة', category: 'اختبار', description: '', customsDetails: '',
    wholesalePrice: 1000, minimumOrderQuantity: 1, customsFeePerUnit: 0,
    variants: [{ color: 'أبيض', size: 'M', stock: 1 }],
  }))
  form.append('media', new File([image], 'demo.png', { type: 'image/png' }))
  const result = await demoRequest('/api/products', { method: 'POST', body: form }) as {
    product: { id: string; media: { id: string }[] }
  }
  const { id, media } = result.product
  assert.match(getDemoProductMediaUrl(id, media[0].id), /^blob:/)
  demoRequest(`/api/products/${id}/media/${media[0].id}`, { method: 'DELETE' })
  assert.throws(() => getDemoProductMediaUrl(id, media[0].id))
  const files = unzipSync(getDemoInvoice('demo-order-1'))
  assert.match(strFromU8(files['xl/worksheets/sheet1.xml']), /DJ-2026-1001/)
})

test('demo trader can shop, submit an order, and use manufacturing and support', () => {
  const catalog = demoRequest('/api/trader-auth/catalog') as {
    products: { id: string; minimumOrderQuantity: number; variants: { id: string; stock: number }[] }[]
  }
  assert.ok(catalog.products.length >= 5)
  const product = catalog.products.find(({ minimumOrderQuantity }) => minimumOrderQuantity > 1)!
  const variant = product.variants.find(({ stock }) => stock >= product.minimumOrderQuantity)!
  const stockBefore = variant.stock
  demoRequest(`/api/trader-auth/cart/items/${variant.id}`, {
    method: 'PUT',
    body: JSON.stringify({ quantity: 1 }),
  })
  assert.throws(() => demoRequest('/api/trader-auth/orders', {
    method: 'POST',
    body: JSON.stringify({ deliveryMethod: 'company_pickup', deliveryAddress: '' }),
  }), /Minimum order quantity/)
  demoRequest(`/api/trader-auth/cart/items/${variant.id}`, {
    method: 'PUT',
    body: JSON.stringify({ quantity: product.minimumOrderQuantity }),
  })
  const submitted = demoRequest('/api/trader-auth/orders', {
    method: 'POST',
    body: JSON.stringify({ deliveryMethod: 'trader_company', deliveryAddress: 'بغداد، المنصور، شارع ١٠' }),
  }) as { order: { id: string; requiresTraderReview: boolean; items: { quantity: number }[] } }
  assert.notEqual(submitted.order.id, 'demo-order-1')
  assert.equal(submitted.order.requiresTraderReview, true)
  assert.equal(submitted.order.items[0].quantity, product.minimumOrderQuantity)
  assert.deepEqual((demoRequest('/api/trader-auth/cart') as { items: unknown[] }).items, [])
  const updatedCatalog = demoRequest('/api/trader-auth/catalog') as typeof catalog
  assert.equal(
    updatedCatalog.products.find(({ id }) => id === product.id)?.variants.find(({ id }) => id === variant.id)?.stock,
    stockBefore - product.minimumOrderQuantity,
  )
  const order = (demoRequest('/api/trader-auth/orders') as { orders: { id: string }[] }).orders.find(({ id }) => id === submitted.order.id)
  assert.ok(order)
  assert.match(strFromU8(unzipSync(getDemoInvoice(submitted.order.id))['xl/worksheets/sheet1.xml']), /DJ-2026-1004/)

  const quotedRequest = (demoRequest('/api/trader-auth/manufacturing/requests') as {
    requests: { id: string; status: string }[]
  }).requests.find(({ status }) => status === 'quoted')!
  const acceptedQuote = demoRequest(`/api/trader-auth/manufacturing/requests/${quotedRequest.id}/decision`, {
    method: 'PATCH',
    body: JSON.stringify({ decision: 'accept' }),
  }) as { request: { status: string } }
  assert.equal(acceptedQuote.request.status, 'accepted')

  const manufacturing = demoRequest('/api/trader-auth/manufacturing/requests', {
    method: 'POST',
    body: JSON.stringify({
      productName: 'مناديل بعلامتي',
      productType: 'منتجات منزلية',
      brandMode: 'private_brand',
      brandName: 'الرافدين',
      quantity: 500,
      specifications: 'مناديل ناعمة بثلاث طبقات وتغليف يحمل العلامة التجارية.',
      traderNotes: '',
    }),
  }) as { request: { id: string; status: string } }
  assert.equal(manufacturing.request.status, 'submitted')
  const decision = demoRequest(`/api/trader-auth/manufacturing/requests/${manufacturing.request.id}/decision`, {
    method: 'PATCH',
    body: JSON.stringify({ decision: 'cancel' }),
  }) as { request: { status: string } }
  assert.equal(decision.request.status, 'cancelled')

  const ticket = demoRequest('/api/trader-auth/support/tickets', {
    method: 'POST',
    body: JSON.stringify({ subject: 'استفسار عن الطلب', message: 'أرغب بمعرفة موعد تجهيز طلبي التجريبي.' }),
  }) as { ticket: { id: string; messages: { message: string }[] } }
  assert.equal(ticket.ticket.messages.length, 1)
  const reply = demoRequest(`/api/trader-auth/support/tickets/${ticket.ticket.id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message: 'شكرًا، أود إضافة ملاحظة على الطلب.' }),
  }) as { ticket: { messages: { message: string }[] } }
  assert.equal(reply.ticket.messages.length, 2)

  const profile = new FormData()
  profile.set('businessLocation', 'بغداد، الكرادة')
  const updatedProfile = demoRequest('/api/trader-auth/business-profile', {
    method: 'PUT',
    body: profile,
  }) as { trader: { businessLocation: string } }
  assert.equal(updatedProfile.trader.businessLocation, 'بغداد، الكرادة')
})
