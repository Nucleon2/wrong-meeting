/** A dropped or stalled download gets another go before anything falls back. */
export async function again<T>(load: () => Promise<T>, tries = 3, limit = 40_000): Promise<T> {
  for (let n = 1; ; n++) {
    let timer = 0
    try {
      return await Promise.race([load(), new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('stalled')), limit) })])
    } catch (e) {
      if (n >= tries) throw e
      await new Promise((r) => setTimeout(r, 400 * n))
    } finally { clearTimeout(timer) }
  }
}
