import { decode, encode } from '@colyseus/schema'

export interface Challenge { seed: number; times: number[] }

// Colyseus binary layout: version, seed, ten centisecond gaps, copy checksum.
// 27 bytes encode as 36 URL-safe characters without padding.
const VERSION = 1
const STARS = 10
const SIZE = 1 + 4 + STARS * 2 + 2

function checksum(bytes: Uint8Array) {
  let sum = 0
  for (let i = 0; i < SIZE - 2; i++) sum = (sum * 31 + bytes[i]) & 0xffff
  return sum
}

export function encodeChallenge({ seed, times }: Challenge): string {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return ''
  if (!Array.isArray(times) || times.length !== STARS) return ''
  const bytes = new Uint8Array(SIZE)
  const it = { offset: 0 }
  encode.uint8(bytes, VERSION, it)
  encode.uint32(bytes, seed, it)
  let previous = 0
  for (const time of times) {
    if (!Number.isFinite(time)) return ''
    const current = Math.round(time * 100)
    const gap = current - previous
    if (gap < 1 || gap > 0xffff) return ''
    encode.uint16(bytes, gap, it)
    previous = current
  }
  encode.uint16(bytes, checksum(bytes), it)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_')
}

export function decodeChallenge(token: string): Challenge | null {
  if (typeof token !== 'string' || token.length !== 36 || !/^[\w-]+$/.test(token)) return null
  const raw = atob(token.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0))
  const it = { offset: 0 }
  if (decode.uint8(bytes, it) !== VERSION) return null
  const seed = decode.uint32(bytes, it)
  const times = []
  let elapsed = 0
  for (let i = 0; i < STARS; i++) {
    const gap = decode.uint16(bytes, it)
    if (!gap) return null
    elapsed += gap
    times.push(elapsed / 100)
  }
  if (decode.uint16(bytes, it) !== checksum(bytes)) return null
  return { seed, times }
}
