const prisma =
  require('../lib/prisma')

async function getRequestCompanyId(request) {
  try {
    await request.jwtVerify()
    if (request.user?.companyId) {
      return Number(request.user.companyId)
    }
  } catch {}

  const value =
    request.headers['x-company-id'] ||
    request.query?.companyId ||
    request.body?.companyId

  return value ? Number(value) : null
}

function cleanText(value) {
  if (value === undefined || value === null) {
    return undefined
  }

  return String(value)
}

function cleanUpdate(data) {
  return Object.fromEntries(
    Object.entries(data || {})
      .filter(([, value]) =>
        value !== undefined
      )
  )
}

async function findEmployeeForRequest(request, reply) {
  const id =
    Number(request.params.id)

  if (!Number.isInteger(id) || id <= 0) {
    reply.code(400)
    return {
      error:
        'Id invalido.'
    }
  }

  const companyId =
    await getRequestCompanyId(request)

  const agent =
    await prisma.agent.findUnique({
      where: {
        id
      }
    })

  if (!agent) {
    reply.code(404)
    return {
      error:
        'Funcionario nao encontrado.'
    }
  }

  if (
    companyId &&
    Number(agent.companyId) !== Number(companyId)
  ) {
    reply.code(403)
    return {
      error:
        'Funcionario nao pertence a este ambiente.'
    }
  }

  return {
    agent,
    companyId:
      companyId || agent.companyId
  }
}

async function safeUpdateMany(delegate, args) {
  if (!delegate || typeof delegate.updateMany !== 'function') {
    return
  }

  try {
    await delegate.updateMany(args)
  } catch {}
}

async function syncAgentHistoryName(currentAgent, nextName) {
  if (!nextName || nextName === currentAgent.name) {
    return
  }

  const where = {
    companyId:
      currentAgent.companyId,
    agentName:
      currentAgent.name
  }

  await safeUpdateMany(prisma.lead, {
    where,
    data: {
      agentName:
        nextName
    }
  })

  await safeUpdateMany(prisma.handoff, {
    where,
    data: {
      agentName:
        nextName
    }
  })

  await safeUpdateMany(prisma.conversation, {
    where,
    data: {
      agentName:
        nextName
    }
  })
}

async function updateEmployeeHandler(request, reply) {
  const result =
    await findEmployeeForRequest(
      request,
      reply
    )

  if (result.error) {
    return {
      success: false,
      error:
        result.error
    }
  }

  try {
    const current =
      result.agent

    const body =
      request.body || {}

    const agentData =
      cleanUpdate({
        name:
          cleanText(body.name),
        role:
          cleanText(body.role),
        objective:
          cleanText(body.objective),
        status:
          cleanText(body.status)
      })

    const profileData =
      cleanUpdate({
        companyName:
          cleanText(body.companyName),
        segment:
          cleanText(body.segment),
        description:
          cleanText(body.description),
        phone:
          cleanText(body.phone),
        email:
          cleanText(body.email),
        website:
          cleanText(body.website)
      })

    const personalityData =
      cleanUpdate({
        style:
          cleanText(body.personalityStyle),
        behavior:
          cleanText(body.personalityBehavior),
        customInstructions:
          cleanText(body.customInstructions)
      })

    await syncAgentHistoryName(
      current,
      agentData.name
    )

    if (Object.keys(agentData).length) {
      await prisma.agent.update({
        where: {
          id:
            current.id
        },
        data:
          agentData
      })
    }

    if (Object.keys(profileData).length) {
      await prisma.agentProfile.upsert({
        where: {
          agentId:
            current.id
        },
        update:
          profileData,
        create: {
          agentId:
            current.id,
          companyName:
            profileData.companyName || 'Empresa',
          segment:
            profileData.segment || null,
          description:
            profileData.description || null,
          phone:
            profileData.phone || null,
          email:
            profileData.email || null,
          website:
            profileData.website || null
        }
      })
    }

    if (Object.keys(personalityData).length) {
      await prisma.agentPersonality.upsert({
        where: {
          agentId:
            current.id
        },
        update:
          personalityData,
        create: {
          agentId:
            current.id,
          style:
            personalityData.style || 'Consultivo',
          behavior:
            personalityData.behavior || null,
          customInstructions:
            personalityData.customInstructions || null
        }
      })
    }

    const freshAgent =
      await prisma.agent.findUnique({
        where: {
          id:
            current.id
        },
        include: {
          profile: true,
          personality: true,
          knowledgeBase: true,
          products: true,
          services: true,
          faqs: true,
          handoffRules: true,
          schedules: true
        }
      })

    return {
      success: true,
      agent:
        freshAgent
    }
  } catch (error) {
    request.log.error(error)

    return reply
      .code(500)
      .send({
        success: false,
        error:
          error.message ||
          'Erro ao salvar dados do agente.'
      })
  }
}

async function setEmployeeStatus(request, reply, status) {
  const result =
    await findEmployeeForRequest(
      request,
      reply
    )

  if (result.error) {
    return {
      success: false,
      error:
        result.error
    }
  }

  const agent =
    await prisma.agent.update({
      where: {
        id:
          result.agent.id
      },
      data: {
        status
      }
    })

  return {
    success: true,
    message:
      status === 'inactive'
        ? 'Funcionario desativado. Conversas, leads e conhecimento foram preservados.'
        : 'Funcionario reativado.',
    agent
  }
}

async function routes(fastify) {
  fastify.get(
    '/employee/:id',
    async (request, reply) => {
      const result =
        await findEmployeeForRequest(
          request,
          reply
        )

      if (result.error) {
        return {
          success: false,
          error:
            result.error
        }
      }

      return await prisma.agent.findUnique({
        where: {
          id:
            result.agent.id
        },
        include: {
          profile: true,
          personality: true,
          knowledgeBase: true,
          products: true,
          services: true,
          faqs: true,
          handoffRules: true,
          schedules: true
        }
      })
    }
  )

  fastify.patch('/employee/:id', updateEmployeeHandler)
  fastify.put('/employee/:id', updateEmployeeHandler)
  fastify.post('/employee/:id/update', updateEmployeeHandler)

  fastify.post(
    '/employee/:id/deactivate',
    async (request, reply) =>
      setEmployeeStatus(request, reply, 'inactive')
  )

  fastify.post(
    '/employee/:id/activate',
    async (request, reply) =>
      setEmployeeStatus(request, reply, 'online')
  )

  fastify.delete(
    '/employee/:id',
    async (request, reply) =>
      setEmployeeStatus(request, reply, 'inactive')
  )
}

module.exports = routes
