import mysql from 'mysql2/promise'
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'

export const config = {
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? '',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'test_dpo_fince',
}

export const pool = mysql.createPool({
  ...config,
  connectionLimit: 10,
  dateStrings: true, // DATE dikembalikan sebagai 'YYYY-MM-DD', bukan Date
  supportBigNumbers: true,
  bigNumberStrings: false,
  decimalNumbers: true,
})

export async function rows<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [r] = await pool.query<RowDataPacket[]>(sql, params)
  return r as T[]
}

export async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await rows<T>(sql, params))[0]
}

export async function exec(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [r] = await pool.query<ResultSetHeader>(sql, params)
  return r
}
