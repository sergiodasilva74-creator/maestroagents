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

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function isPositiveConfirmation(message) {
  const text =
    normalizeText(message)

  return /^(sim|s|isso|ok|correto|certo|tudo certo|confirmo|pode confirmar|pode finalizar|finalizar|esta correto|ta correto|perfeito|positivo)[.! ]*$/.test(text)
}

function askedForFinalConfirmation(message) {
  const text =
    normalizeText(message)

  return /esta tudo correto|tudo correto|dados estao corretos|confirma os dados|confirmar os dados|preciso confirmar|por favor confirme|apos a confirmacao|posso finalizar|para confirmar/.test(text)
}

function extractFromText(text, pattern) {
  const match =
    String(text || '').match(pattern)

  return match?.[1]?.trim() || null
}

function askedForCommercialDecision(message) {
  const text =
    normalizeText(message)

  return /agendar ou receber|agendamento ou cotacao|receber cotacao|receber a cotacao|receber orcamento|prosseguir com o agendamento|prosseguir com a cotacao|gostaria de agendar|voce gostaria de agendar/.test(text)
}

function extractPhone(conversationText) {
  return extractFromText(
    conversationText,
    /(?:telefone|whatsapp)[:\s]+(\+?\d[\d\s().-]{8,18})/i
  ) ||
  extractFromText(
    conversationText,
    /(\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}\b)/i
  )
}

function extractClientName(conversationText) {
  return extractFromText(
    conversationText,
    /nome[:\s]+([A-Za-zÀ-ÿ' ]{5,70})/i
  ) ||
  extractFromText(
    conversationText,
    /(?:sou|me chamo|meu nome e|meu nome é)\s+([A-Za-zÀ-ÿ' ]{5,70})/i
  ) ||
  extractFromText(
    conversationText,
    /(?:^|\n)\s*([A-Za-zÀ-ÿ']+(?:\s+[A-Za-zÀ-ÿ']+){1,5})\s*,?\s*(?:\+?\d|$)/i
  )
}

function hasLeadBasics(messages) {
  const conversationText =
    messages
      .map(item => item.content)
      .join('\n')

  return Boolean(
    extractClientName(conversationText) &&
    extractPhone(conversationText)
  )
}

function buildDeterministicFinalAnswer({
  profile,
  messages,
  currentMessage
}) {
  const conversationText =
    messages
      .map(item =>
        item.content
      )
      .join('\n')

  const name =
    extractClientName(conversationText)

  const phone =
    extractPhone(conversationText)

  const email =
    extractFromText(
      conversationText,
      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
    )

  const service =
    extractFromText(
      conversationText,
      /(?:servico|serviço|procedimento)[:\s]+([^\n\r]+)/i
    ) ||
    extractFromText(
      conversationText,
      /servi(?:c|ç)o ["“”']?([^"“”'\n\r]+)["“”']?/i
    ) ||
    (normalizeText(conversationText).includes('limpeza de pele')
      ? 'limpeza de pele'
      : 'atendimento solicitado')

  const dateTime =
    extractFromText(
      conversationText,
      /(?:data e horario|data e horário|preferencia|agendamento).*?:\s*([^\n\r]+)/i
    ) ||
    extractFromText(
      conversationText,
      /\b((?:segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo)[^.\n\r,]*(?:as|às)\s*\d{1,2}(?::\d{2}|h\d{0,2})?)\b/i
    )

  const parts =
    [
      `Perfeito${name ? `, ${name.split(' ')[0]}` : ''}. Seu interesse em ${service} foi registrado${dateTime ? ` para ${dateTime}` : ''}.`,
      `A equipe da ${profile?.companyName || 'empresa'} confirmara pelo WhatsApp${email ? ' e tambem por e-mail' : ''}. Estou finalizando este atendimento.`
    ]

  return parts.join(' ')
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

      const previousAssistant =
        assistantMessages.at(-1)

      if (
        previousAssistant &&
        isPositiveConfirmation(message) &&
        hasLeadBasics(history) &&
        (
          askedForFinalConfirmation(previousAssistant.content) ||
          askedForCommercialDecision(previousAssistant.content)
        )
      ) {
        const answer =
          buildDeterministicFinalAnswer({
            profile:
              context.profile,
            messages:
              history,
            currentMessage:
              message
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

