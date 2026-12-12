import { z } from 'zod'

const nonEmpty = (max = 200) => z.string().trim().min(1).max(max)
const futureDate = z.coerce.date().refine((value) => value > new Date(), 'Choose a future date and time.')

const vibeEnum = z.enum(['chill', 'adventure', 'foodie', 'chaos'])

export const createGroupSchema = z.object({
  name: nonEmpty(80),
  description: z.string().trim().max(500).optional().default(''),
  vibe: vibeEnum.optional().default('chill'),
}).strict()

export const updateGroupSchema = createGroupSchema.partial().strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide a group name, description, or vibe to update.',
})

export const memberRoleSchema = z.object({ role: z.enum(['ADMIN', 'MEMBER']) }).strict()

export const inviteSchema = z.object({ code: nonEmpty(100) }).strict()

export const createPollSchema = z.object({
  title: nonEmpty(160),
  type: z.enum(['PLACE', 'DATE', 'TIME', 'BUDGET', 'OTHER']).default('OTHER'),
  deadline: futureDate.optional(),
  options: z.array(nonEmpty(160)).min(2).max(12),
}).strict().refine((value) => new Set(value.options.map((option) => option.toLowerCase())).size === value.options.length, {
  message: 'Poll options must be unique.',
  path: ['options'],
})

export const voteSchema = z.object({ optionId: z.string().uuid() }).strict()

export const pollReactionSchema = z.object({
  emoji: z.enum(['🔥', '🫡', '🍕', '💀', '🎉', '❤️']),
}).strict()

export const pollVetoSchema = z.object({
  optionId: z.string().uuid(),
}).strict()

export const pollSpinSchema = z.object({
  optionId: z.string().uuid().optional(),
}).strict()

export const placeSwipeSchema = z.object({
  liked: z.boolean(),
}).strict()

export const createPlaceSchema = z.object({
  name: nonEmpty(120),
  address: z.string().trim().max(300).optional().default(''),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  estimatedCost: z.number().int().min(0).nullable().optional(),
  category: z.enum(['food', 'outdoors', 'entertainment', 'culture', 'shopping', 'other']).default('other'),
  tags: z.array(z.enum(['veg_friendly', 'alcohol_free', 'wheelchair_accessible', 'serves_alcohol', 'non_veg_only', 'halal_friendly', 'pet_friendly'])).max(7).optional().default([]),
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null), {
  message: 'Latitude and longitude must be provided together.',
  path: ['latitude'],
})

export const createOutingSchema = z.object({
  title: nonEmpty(160),
  eventDate: futureDate,
  placeId: z.string().uuid().nullable().optional(),
  meetingPoint: z.string().trim().max(300).optional().default(''),
  budget: z.number().int().min(0).nullable().optional(),
}).strict()

export const rsvpSchema = z.object({
  response: z.enum(['GOING', 'MAYBE', 'NOT_GOING', 'PENDING']),
}).strict()

export const liveStatusSchema = z.object({
  status: z.enum(['ON_MY_WAY', 'COFFEE', 'LATE_10', 'AT_SPOT', 'NONE']),
}).strict()

export const packingItemSchema = z.object({
  label: nonEmpty(80),
  emoji: z.string().trim().min(1).max(8).optional().default('🎒'),
}).strict()

export const scrapbookSchema = z.object({
  scrapbookNote: z.string().trim().max(280),
}).strict()

export const createExpenseSchema = z.object({
  description: nonEmpty(160),
  amount: z.number().int().positive().max(100000000),
  outingId: z.string().uuid().nullable().optional(),
  participantIds: z.array(z.string().uuid()).min(1).optional(),
  isLuckyDraw: z.boolean().optional().default(false),
  treatedBy: z.string().uuid().optional(),
  items: z.array(z.object({
    name: nonEmpty(100),
    price: z.number().int().positive().max(100000000),
    claimedByIds: z.array(z.string().uuid()).optional().default([]),
  }).strict()).min(1).max(50).optional(),
}).strict()

export const availabilitySlotSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: z.enum(['morning', 'afternoon', 'evening', 'night']),
  status: z.enum(['FREE', 'MAYBE', 'NONE']),
}).strict()

export const availabilityToPollSchema = z.object({
  title: nonEmpty(160).optional(),
  options: z.array(nonEmpty(160)).min(2).max(8),
}).strict()

export const liveLocationSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  durationMinutes: z.number().int().min(15).max(360).optional().default(120),
  stop: z.boolean().optional().default(false),
}).strict()

export const outingPhotoSchema = z.object({
  imageData: z.string().min(10).max(600000),
  caption: z.string().trim().max(160).optional().default(''),
}).strict()

export const outingRatingSchema = z.object({
  placeScore: z.number().int().min(1).max(5),
  vibeScore: z.number().int().min(1).max(5),
  hostScore: z.number().int().min(1).max(5),
  comment: z.string().trim().max(280).optional().default(''),
}).strict()

export const outingMessageSchema = z.object({
  text: nonEmpty(500),
}).strict()

export const outingMessageReactSchema = z.object({
  emoji: z.enum(['👍', '😂', '🔥', '❤️', '🎉']),
}).strict()

export const mysteryOutingSchema = z.object({
  title: nonEmpty(160),
  eventDate: futureDate,
  maxBudget: z.number().int().min(0).nullable().optional(),
}).strict()

export const updateOutingSchema = z.object({
  title: nonEmpty(160).optional(),
  eventDate: futureDate.optional(),
  meetingPoint: z.string().trim().max(300).optional(),
  budget: z.number().int().min(0).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one outing field to update.',
})

export const expenseSettlementSchema = z.object({ settled: z.boolean() }).strict()

export const placesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.enum(['food', 'outdoors', 'entertainment', 'culture', 'shopping', 'other']).optional(),
  maxCost: z.coerce.number().int().min(0).optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().max(1000).optional(),
  savedOnly: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null), {
  message: 'Latitude and longitude must be provided together.',
  path: ['latitude'],
}).refine((value) => value.radiusKm === undefined || value.latitude !== undefined, {
  message: 'A location is required to filter by distance.',
  path: ['latitude'],
})

export const googlePlacesQuerySchema = z.object({
  query: z.string().trim().max(120).optional(),
  category: z.enum(['all', 'cafe', 'food', 'cinema', 'park', 'games', 'shopping', 'culture']).optional().default('all'),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radiusMeters: z.coerce.number().int().min(500).max(50000).optional().default(5000),
}).strict().refine((value) => (value.latitude == null) === (value.longitude == null), {
  message: 'Latitude and longitude must be provided together.',
  path: ['latitude'],
}).refine((value) => Boolean(value.query?.trim()) || value.latitude !== undefined, {
  message: 'Provide a search query or a center location.',
  path: ['query'],
})

export const calendarQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).strict().refine((value) => !value.from || !value.to || value.from <= value.to, {
  message: 'The start date must be before the end date.',
  path: ['to'],
})
