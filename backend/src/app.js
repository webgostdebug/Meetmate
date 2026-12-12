import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { createAuthService } from './services/authService.js'
import { createFeatureService } from './services/featureService.js'
import { createGooglePlacesService } from './services/googlePlacesService.js'
import { createRoutes } from './routes/index.js'
import { originCheck } from './middleware/security.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'

/** Builds the Express app. `prisma` is passed in so tests can supply a stand-in database. */
export function createApp({ prisma, config, limiterOptions }) {
  const app = express()
  if (config.TRUST_PROXY) app.set('trust proxy', config.TRUST_PROXY)
  app.disable('x-powered-by')

  app.use(helmet())
  app.use(cors({ origin: config.FRONTEND_URL, credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use(originCheck(config.FRONTEND_URL))

  const authService = createAuthService({ prisma, config })
  const featureService = createFeatureService({ prisma })
  const googlePlacesService = createGooglePlacesService({ apiKey: config.GOOGLE_MAPS_API_KEY })
  app.use('/api', createRoutes({ authService, featureService, googlePlacesService, config, limiterOptions }))

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
