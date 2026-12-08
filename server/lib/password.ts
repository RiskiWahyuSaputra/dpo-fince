import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scryptAsync(pw, salt, 64)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function cekPassword(pw: string, hash: string): Promise<boolean> {
  const [algo, saltHex, keyHex] = hash.split('$')
  if (algo !== 'scrypt' || !saltHex || !keyHex) return false
  const key = await scryptAsync(pw, Buffer.from(saltHex, 'hex'), 64)
  const simpan = Buffer.from(keyHex, 'hex')
  return simpan.length === key.length && timingSafeEqual(simpan, key)
}
