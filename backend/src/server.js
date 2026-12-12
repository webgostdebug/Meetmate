import { loadConfig } from './config/env.js'
import { createPrisma } from './config/prisma.js'
import { createApp } from './app.js'
import { createFeatureService } from './services/featureService.js'

const config = loadConfig()
const prisma = createPrisma(config.DATABASE_URL)
const app = createApp({ prisma, config })
const features = createFeatureService({ prisma })

const server = app.listen(config.PORT, () => {
  console.log(`MeetMate API running on http://localhost:${config.PORT}`)
})

const processReminders = () => {
  features.markDueReminders().catch((error) => console.error('[reminders] Failed to process scheduled reminders.', error))
}
processReminders()
const reminderTimer = setInterval(processReminders, 60_000)

const shutdown = async () => {
  clearInterval(reminderTimer)
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
