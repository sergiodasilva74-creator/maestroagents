require('dotenv').config()

const fastify = require('fastify')({
  logger: true
})

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
*/

fastify.register(require('@fastify/cors'), {
  origin: '*'
})

fastify.register(require('@fastify/multipart'), {
  limits: {
    fileSize: 10 * 1024 * 1024
  }
})

/*
|--------------------------------------------------------------------------
| JWT
|--------------------------------------------------------------------------
*/

fastify.register(require('@fastify/jwt'), {
  secret: process.env.JWT_SECRET
})

/*
|--------------------------------------------------------------------------
| ROUTES
|--------------------------------------------------------------------------
*/

fastify.register(require('./routes/userRoutes'))

fastify.register(require('./routes/authRoutes'))

fastify.register(require('./routes/aiRoutes'))

fastify.register(
  require('./routes/brainRoutes')
)

fastify.register(
  require('./routes/operationRoutes')
)

fastify.register(
  require('./routes/webhookRoutes')
)

fastify.register(
  require('./routes/agentRoutes')
)

fastify.register(
  require('./routes/executiveRoutes')
)

fastify.register(
  require('./routes/dashboardRoutes')
)

fastify.register(
  require('./routes/commandCenterRoutes')
)

fastify.register(
  require('./routes/statusRoutes')
)

fastify.register(
  require('./routes/activityRoutes')
)

fastify.register(
  require('./routes/coachRoutes')
)

fastify.register(
  require('./routes/builderRoutes')
)

fastify.register(
  require('./routes/personalityRoutes')
)

fastify.register(
  require('./routes/digitalEmployeeRoutes')
)

fastify.register(
  require('./routes/templateRoutes')
)

fastify.register(
  require('./routes/employeeTestRoutes')
)

fastify.register(
  require('./routes/chatSessionRoutes')
)

fastify.register(
  require('./routes/mayaRoutes')
)

fastify.register(
  require('./routes/employeeLabRoutes')
)

fastify.register(
  require('./routes/knowledgeRoutes')
)

fastify.register(
  require('./routes/agentDashboardRoutes')
)

fastify.register(
  require('./routes/employeeRoutes')
)

fastify.register(
  require('./routes/employeeDesignerRoutes')
)

/*
|--------------------------------------------------------------------------
| ROOT
|--------------------------------------------------------------------------
*/

fastify.get('/', async () => {

  return {
    status: 'MAestro Agents API Online 🚀'
  }

})

/*
|--------------------------------------------------------------------------
| SERVER
|--------------------------------------------------------------------------
*/

const start = async () => {

  try {

    await fastify.listen({
      port: process.env.PORT,
      host: '0.0.0.0'
    })

    console.log('Servidor online')

  } catch (err) {

    fastify.log.error(err)

    process.exit(1)

  }

}

start()
