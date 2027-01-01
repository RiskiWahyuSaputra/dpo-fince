/** Salin teks ke clipboard, dengan cadangan untuk browser tanpa izin clipboard */
export async function salinTeks(teks: string) {
  try {
    await navigator.clipboard.writeText(teks)
  } catch {
    // Cadangan untuk browser tanpa izin clipboard
    const t = document.createElement('textarea')
    t.value = teks
    document.body.append(t)
    t.select()
    document.execCommand('copy')
    t.remove()
  }
}
