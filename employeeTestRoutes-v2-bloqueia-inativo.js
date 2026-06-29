const {
  buildEmployeePrompt
} = require('../services/promptBuilder')

const prisma =
  require('../lib/prisma')

const {
  askAI
} = require('../services/maestroAI')

const {
  captureLeadFromConversation
} = require('../services/customerMonitorService')

async function getAgentContext(agentId) {
  const [
    agent,
    profile,
    personality,
    knowledgeBase,
    schedules,
    products,
    services,
    faqs,
    handoffRules
  ] = await Promise.all([

    prisma.agent.findUnique({
      where: {
        id: agentId
      }
    }),

    prisma.agentProfile.findUnique({
      where: {
        agentId
      }
    }),

    prisma.agentPersonality.findUnique({
      where: {
        agentId
      }
    }),

    prisma.agentKnowledgeBase.findUnique({
      where: {
        agentId
      }
    }),

    prisma.agentSchedule.findMany({
      where: {
        agentId
      }
    }),

    prisma.agentProduct.findMany({
      where: {
        agentId
      }
    }),

    prisma.agentService.findMany({
      where: {
        agentId
      }
    }),

    prisma.agentFaq.findMany({
      where: {
        agentId
      }
    }),

    prisma.agentHandoffRule.findMany({
      where: {
        agentId
      }
    })

  ])

  return {
    agent,
    profile,
    personality,
    knowledgeBase,
    schedules,
    products,
    services,
    faqs,
    handoffRules
  }
}

async function getOrCreateSession({
  agentId,
  sessionId
}) {
  if (sessionId) {
    const existing =
      await prisma.chatSession.findFirst({
        where: {
          id:
            Number(sessionId),
          agentId
        }
      })

    if (existing) {
      return existing
    }
  }

  return await prisma.chatSession.create({
    data: {
      agentId
    }
  })
}

async function getSessionMessages(sessionId) {
  const messages =
    await prisma.chatMessage.findMany({
      where: {
        sessionId
      },
      orderBy: {
        createdAt: 'asc'
      }
    })

  return messages
}

async function routes(fastify) {

  fastify.get(
    '/employee-test/:agentId/latest',
    async (request) => {

      const agentId =
        Number(request.params.agentId)

      if (
        !Number.isInteger(agentId) ||
        agentId <= 0
      ) {
        return {
          success: false,
          error:
            'agentId invalido.'
        }
      }

      const session =
        await prisma.chatSession.findFirst({
          where: {
            agentId
          },
          orderBy: {
            createdAt: 'desc'
          }
        })

      if (!session) {
        return {
          success: true,
          sessionId: null,
          messages: []
        }
      }

      const messages =
        await getSessionMessages(session.id)

      return {
        success: true,
        sessionId:
          session.id,
        messages
      }

    }
  )

  fastify.post(
    '/employee-test/:agentId/reset',
    async (request) => {

      const agentId =
        Number(request.params.agentId)

      const session =
        await prisma.chatSession.create({
          data: {
            agentId
          }
        })

      return {
        success: true,
        sessionId:
          session.id,
        messages: []
      }

    }
  )

  fastify.post(
    '/employee-test/chat',
    async (request, reply) => {

      const {
        agentId,
        sessionId,
        message
      } = request.body || {}

      const parsedAgentId =
        Number(agentId)

      if (
        !Number.isInteger(parsedAgentId) ||
        parsedAgentId <= 0
      ) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'agentId invalido.'
          })
      }

      if (
        !message ||
        !String(message).trim()
      ) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'message e obrigatorio.'
          })
      }

      const context =
        await getAgentContext(parsedAgentId)

      if (!context.agent) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario digital nao encontrado.'
          })
      }

      if (/inactive|inativo|disabled|desativado/i.test(context.agent.status || '')) {
        return reply
          .code(423)
          .send({
            success: false,
            error:
              'Este funcionario digital esta inativo. Reative o agente antes de testar.'
          })
      }

      const session =
        await getOrCreateSession({
          agentId:
            parsedAgentId,
          sessionId
        })

      await prisma.chatMessage.create({
        data: {
          sessionId:
            session.id,
          role:
            'user',
          content:
            String(message).trim()
        }
      })

      const history =
        await getSessionMessages(session.id)

      const assistantMessages =
        history.filter(item =>
          item.role === 'assistant'
        )

      const firstInteraction =
        assistantMessages.length === 0

      const hour =
        new Date().getHours()

      const greeting =
        hour >= 5 && hour < 12
          ? 'Bom dia'
          : hour >= 12 && hour < 18
          ? 'Boa tarde'
          : 'Boa noite'

      const prompt =
        buildEmployeePrompt({

          ...context,

          history,

          firstInteraction,

          greeting

        })

      const answer =
        await askAI({
          mode:
            'agent',
          prompt,
          context: {}
        })

      await prisma.chatMessage.create({
        data: {
          sessionId:
            session.id,
          role:
            'assistant',
          content:
            answer
        }
      })

      const messages =
        await getSessionMessages(session.id)

      await captureLeadFromConversation({
        prisma,
        agent:
          context.agent,
        profile:
          context.profile,
        knowledgeBase:
          context.knowledgeBase,
        session,
        history:
          messages
      })

      return {
        success: true,
        sessionId:
          session.id,
        answer,
        messages
      }

    }
  )

}

module.exports = routes
