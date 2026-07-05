const prisma = require('../lib/prisma')

async function getTenant(request, reply) {
  try {
    await request.jwtVerify()
  } catch {
    reply.code(401).send({
      success: false,
      error: 'Token invalido ou ausente.'
    })
    return null
  }

  const companyId = Number(request.user?.companyId)

  if (!companyId) {
    reply.code(403).send({
      success: false,
      error: 'Empresa nao identificada no token.'
    })
    return null
  }

  return {
    companyId,
    userId: request.user?.id
  }
}

async function findAgentForTenant(agentId, companyId) {
  return prisma.agent.findFirst({
    where: {
      id: Number(agentId),
      companyId
    }
  })
}

async function setAgentStatus(request, reply, status) {
  const tenant = await getTenant(request, reply)

  if (!tenant) {
    return
  }

  const agentId = Number(request.params.id)

  if (!agentId) {
    reply.code(400).send({
      success: false,
      error: 'ID do agente invalido.'
    })
    return
  }

  const agent = await findAgentForTenant(agentId, tenant.companyId)

  if (!agent) {
    reply.code(404).send({
      success: false,
      error: 'Agente nao encontrado neste ambiente.'
    })
    return
  }

  const updatedAgent = await prisma.agent.update({
    where: {
      id: agent.id
    },
    data: {
      status
    }
  })

  reply.send({
    success: true,
    agent: updatedAgent
  })
}

async function routes(fastify) {
  fastify.get('/agent-publication/:id/status', async (request, reply) => {
    const tenant = await getTenant(request, reply)

    if (!tenant) {
      return
    }

    const agentId = Number(request.params.id)
    const agent = await findAgentForTenant(agentId, tenant.companyId)

    if (!agent) {
      reply.code(404).send({
        success: false,
        error: 'Agente nao encontrado neste ambiente.'
      })
      return
    }

    reply.send({
      success: true,
      status: agent.status || 'online',
      agent
    })
  })

  fastify.post('/agent-publication/:id/publish', async (request, reply) => {
    await setAgentStatus(request, reply, 'published')
  })

  fastify.post('/agent-publication/:id/unpublish', async (request, reply) => {
    await setAgentStatus(request, reply, 'online')
  })

  fastify.post('/agent-publication/:id/deactivate', async (request, reply) => {
    await setAgentStatus(request, reply, 'inactive')
  })

  fastify.post('/agent-publication/:id/activate', async (request, reply) => {
    await setAgentStatus(request, reply, 'online')
  })
}

module.exports = routes
