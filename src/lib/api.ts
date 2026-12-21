import { demoRequest } from '../demo/api'
import { getDemoInvoice } from '../demo/commerce'

export type ApiErrorPayload = {
  error?: string
  message?: string
  details?: { field: string; message: string }[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorPayload['details']

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message ?? 'تعذر إكمال الطلب.')
    this.name = 'ApiError'
    this.status = status
    this.code = payload.error ?? 'API_ERROR'
    this.details = payload.details
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    return demoRequest(path, init) as T
  }
  const headers = new Headers(init.headers)
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
  })

  if (response.status === 204) {
    if (!response.ok) throw new ApiError(response.status, {})
    return undefined as T
  }

  const payload: unknown = await response.json()
  if (!response.ok) {
    throw new ApiError(response.status, payload as ApiErrorPayload)
  }
  return payload as T
}

export async function downloadFile(path: string, fallbackFilename: string): Promise<void> {
  let blob: Blob
  let filename = fallbackFilename
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const match = path.match(/^\/api\/(?:trader-auth\/)?orders\/([^/]+)\/invoice\.xlsx$/)
    if (!match) throw new Error('تنزيل هذا الملف غير متاح في المعاينة التجريبية.')
    blob = new Blob([new Uint8Array(getDemoInvoice(match[1])).buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
  } else {
    const response = await fetch(path, { credentials: 'same-origin' })
    if (!response.ok) {
      const payload = response.headers.get('content-type')?.includes('application/json')
        ? await response.json() as ApiErrorPayload
        : {}
      throw new ApiError(response.status, payload)
    }
    blob = await response.blob()
    const contentDisposition = response.headers.get('content-disposition') ?? ''
    filename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1] ?? fallbackFilename
  }

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
