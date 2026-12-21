import { handleCommerceDemo, handleTraderCommerceDemo } from './commerce'
import { handleManagementDemo } from './management'
import { demoUser, setDemoUser } from './session'

export function demoRequest(path: string, init: RequestInit = {}): unknown {
  const method = (init.method ?? 'GET').toUpperCase()
  let body: unknown = undefined
  if (typeof init.body === 'string') {
    body = JSON.parse(init.body) as unknown
  } else if (init.body instanceof FormData) {
    body = init.body
  } else if (init.body != null) {
    throw new Error('نوع البيانات غير مدعوم في المعاينة التجريبية.')
  }

  if (path === '/api/auth/profile' && method === 'PATCH') {
    if (!body || typeof body !== 'object' || !('fullName' in body) || !('username' in body) || !('email' in body)
      || typeof body.fullName !== 'string' || typeof body.username !== 'string' || typeof body.email !== 'string') {
      throw new Error('بيانات الحساب التجريبي غير صحيحة.')
    }
    setDemoUser({ ...demoUser, fullName: body.fullName, username: body.username, email: body.email })
    return { user: demoUser }
  }
  if (path === '/api/auth/password' && method === 'PATCH') {
    throw new Error('لا توجد كلمة مرور للحساب التجريبي، ولا يمكن تغييرها.')
  }

  const traderCommerce = handleTraderCommerceDemo(path, method, body)
  if (traderCommerce !== undefined) return traderCommerce
  const commerce = handleCommerceDemo(path, method, body)
  if (commerce !== undefined) return commerce
  const management = handleManagementDemo(path, method, body)
  if (management !== undefined) return management
  throw new Error('هذه العملية غير متاحة في المعاينة التجريبية.')
}
