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
