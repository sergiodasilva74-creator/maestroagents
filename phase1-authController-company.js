const authService = require('../services/authService')

async function register(request, reply) {
  try {
    const user = await authService.register(request.body || {})

    const token = await reply.jwtSign({
      id: user.id,
      email: user.email,
      companyId: user.companyId
    })

    return reply.send({
      token,
      user
    })
  } catch (error) {
    return reply.status(400).send({
      error: error.message
    })
  }
}

async function login(request, reply) {
  try {
    const user = await authService.login(request.body || {})

    const token = await reply.jwtSign({
      id: user.id,
      email: user.email,
      companyId: user.companyId
    })

    return reply.send({
      token,
      user
    })
  } catch (error) {
    return reply.status(401).send({
      error: error.message
    })
  }
}

async function me(request, reply) {
  try {
    await request.jwtVerify()

    return reply.send({
      user: request.user
    })
  } catch (error) {
    return reply.status(401).send({
      error: 'Sessao invalida ou expirada.'
    })
  }
}

module.exports = {
  register,
  login,
  me
}
