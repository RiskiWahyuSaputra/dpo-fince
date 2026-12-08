export function muat<T>(key: string, cadangan: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...cadangan, ...JSON.parse(raw) } : cadangan
  } catch {
    return cadangan
  }
}

export function simpan(key: string, nilai: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(nilai))
  } catch {
    /* storage penuh / diblokir: abaikan */
  }
}
