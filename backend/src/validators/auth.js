import { z } from 'zod'

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254)
// bcrypt only uses the first 72 bytes, so we cap the length instead of silently truncating.
const password = z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Password must be at most 72 characters.')

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(60),
  email,
  password,
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(200),
})

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your name.').max(60).optional(),
    avatarUrl: z.string().url().max(500).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    maxBudget: z.number().int().min(0).max(1000000).nullable().optional(),
    dealbreakers: z.array(z.enum(['veg_only', 'no_alcohol', 'wheelchair_access', 'halal', 'pet_friendly'])).max(5).optional(),
    upiId: z.string().trim().max(100).nullable().optional(),
    currentPassword: z.string().min(1).max(200).optional(),
    newPassword: password.optional(),
  })
  .strict()
  .refine((v) => !v.newPassword || v.currentPassword, { message: 'Enter your current password to set a new one.', path: ['currentPassword'] })
  .refine((v) => (v.latitude === undefined) === (v.longitude === undefined), { message: 'Latitude and longitude must be updated together.', path: ['latitude'] })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' })
