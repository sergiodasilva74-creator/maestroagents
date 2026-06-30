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

function validId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0
}

async function findAgentForRequest(request, reply) {
  const id =
    Number(request.params.id)

  if (!validId(id)) {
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
      },
      include: {
        company: true
      }
    })

  if (!agent) {
    reply.code(404)
    return {
      error:
        'Agente nao encontrado.'
    }
  }

  if (
    companyId &&
    Number(agent.companyId) !== Number(companyId)
  ) {
    reply.code(403)
    return {
      error:
        'Agente nao pertence a este ambiente.'
    }
  }

  return {
    agent,
    companyId:
      companyId || agent.companyId
  }
}

async function routes(fastify) {

  fastify.get(
    '/agents',
    async (request) => {
      const companyId =
        await getRequestCompanyId(request)

      if (!companyId) {
        return []
      }

      return await prisma.agent.findMany({
        where: {
          companyId
        },
        include: {
          company: true,
          profile: true,
          personality: true,
          knowledgeBase: true
        },
        orderBy: {
          createdAt:
            'desc'
        }
      })
    }
  )

  fastify.get(
    '/agents/:id',
    async (request, reply) => {
      const result =
        await findAgentForRequest(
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

      return result.agent
    }
  )

  fastify.post(
    '/agents',
    async (request, reply) => {
      const body =
        request.body || {}

      const companyId =
        await getRequestCompanyId(request)

      const finalCompanyId =
        companyId ||
        Number(body.companyId)

      if (!validId(finalCompanyId)) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Empresa nao identificada para criar o agente.'
          })
      }

      const agent =
        await prisma.agent.create({
          data: {
            name:
              body.name,
            role:
              body.role,
            objective:
              body.objective,
            channel:
              body.channel || null,
            prompt:
              body.prompt || null,
            status:
              body.status || 'online',
            companyId:
              finalCompanyId
          }
        })

      return {
        success: true,
        agent
      }
    }
  )

  fastify.post(
    '/agents/:id/duplicate',
    async (request, reply) => {
      const result =
        await findAgentForRequest(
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
        result.agent

      const duplicated =
        await prisma.agent.create({
          data: {
            name:
              `${agent.name} Copy`,
            role:
              agent.role,
            objective:
              agent.objective,
            channel:
              agent.channel,
            prompt:
              agent.prompt,
            status:
              agent.status,
            companyId:
              result.companyId
          }
        })

      return {
        success: true,
        agent:
          duplicated
      }
    }
  )

  fastify.put(
    '/agents/:id',
    async (request, reply) => {
      const result =
        await findAgentForRequest(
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

      const {
        companyId,
        id,
        createdAt,
        company,
        ...safeData
      } = request.body || {}

      const agent =
        await prisma.agent.update({
          where: {
            id:
              result.agent.id
          },
          data:
            safeData
        })

      return {
        success: true,
        agent
      }
    }
  )

  fastify.delete(
    '/agents/:id',
    async (request, reply) => {
      const result =
        await findAgentForRequest(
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
            status:
              'inactive'
          }
        })

      return {
        success: true,
        message:
          'Agente desativado. Historico, leads e conhecimento foram preservados.',
        agent
      }
    }
  )

  fastify.get(
    '/workforce/metrics',
    async (request) => {
      const companyId =
        await getRequestCompanyId(request)

      if (!companyId) {
        return []
      }

      const agents =
        await prisma.agent.findMany({
          where: {
            companyId
          }
        })

      return await Promise.all(
        agents.map(async agent => {
          const where = {
            companyId,
            agentName:
              agent.name
          }

          const [
            leads,
            handoffs,
            conversations
          ] = await Promise.all([
            prisma.lead.count({
              where
            }),
            prisma.handoff.count({
              where
            }),
            prisma.conversation.count({
              where
            })
          ])

          return {
            agentId:
              agent.id,
            conversations,
            leads,
            handoffs
          }
        })
      )
    }
  )

  fastify.get(
    '/executive/summary',
    async (request) => {
      const companyId =
        await getRequestCompanyId(request)

      if (!companyId) {
        return {
          agents: 0,
          conversations: 0,
          leads: 0,
          handoffs: 0,
          conversion: 0,
          summary:
            'Empresa nao identificada.'
        }
      }

      const [
        agents,
        conversations,
        leads,
        handoffs
      ] = await Promise.all([
        prisma.agent.count({
          where: {
            companyId
          }
        }),
        prisma.conversation.count({
          where: {
            companyId
          }
        }),
        prisma.lead.count({
          where: {
            companyId
          }
        }),
        prisma.handoff.count({
          where: {
            companyId
          }
        })
      ])

      const conversion =
        conversations === 0
          ? 0
          : Math.round(
              (leads / conversations) * 100
            )

      return {
        agents,
        conversations,
        leads,
        handoffs,
        conversion,
        summary:
          `A operacao possui ${agents} funcionarios digitais, ${conversations} conversas registradas, ${leads} leads gerados e taxa de conversao de ${conversion}%.`
      }
    }
  )
}

module.exports = routes
