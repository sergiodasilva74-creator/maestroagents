const authController = require('../controllers/authController')

async function routes(fastify) {
  fastify.post('/auth/register', authController.register)

  fastify.post('/auth/login', authController.login)

  fastify.get('/auth/me', authController.me)
}

module.exports = routes
