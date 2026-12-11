export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  const res = await fetch(`/api${url}`, {
    method,
    credentials: 'same-origin',
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/auth')) window.dispatchEvent(new CustomEvent('sesi-habis', { detail: data.error }))
    throw new ApiError(res.status, data.error ?? `Gagal (${res.status})`)
  }
  return data as T
}

export const api = {
  get: <T>(url: string) => req<T>('GET', url),
  post: <T>(url: string, body?: unknown) => req<T>('POST', url, body),
  put: <T>(url: string, body?: unknown) => req<T>('PUT', url, body),
  del: <T>(url: string) => req<T>('DELETE', url),
}

/** Unduh file dari API (nama file dari header Content-Disposition) */
export async function unduh(url: string): Promise<string> {
  const res = await fetch(`/api${url}`, { credentials: 'same-origin' })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    if (res.status === 401) window.dispatchEvent(new CustomEvent('sesi-habis', { detail: data.error }))
    throw new ApiError(res.status, data.error ?? `Gagal mengunduh (${res.status})`)
  }
  const cd = res.headers.get('Content-Disposition') ?? ''
  const nama = decodeURIComponent(cd.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? cd.match(/filename="([^"]+)"/)?.[1] ?? 'unduhan')
  const href = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href, download: nama })
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
  return nama
}
