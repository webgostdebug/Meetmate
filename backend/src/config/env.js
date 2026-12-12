import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  SESSION_DAYS: z.coerce.number().int().positive().default(14),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  GOOGLE_MAPS_API_KEY: z.string().trim().optional().default(''),
})

export function loadConfig(source = process.env) {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${problems}\nCheck backend/.env (see .env.example).`)
  }
  return parsed.data
}
