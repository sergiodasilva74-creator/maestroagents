const prisma =
  require('../lib/prisma')

const {
  parseLeadMessage
} = require('../services/customerMonitorService')

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function extractPhone(text) {
  const match =
    String(text || '').match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/)

  return match
    ? match[0].replace(/\D/g, '')
    : ''
}

function extractEmail(text) {
  const match =
    String(text || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)

  return match?.[0] || ''
}

function isValidName(value) {
  const text =
    String(value || '').trim()

  const normalized =
    normalize(text)

  if (
    !text ||
    text.length < 5 ||
    text.length > 80 ||
    /\d/.test(text)
  ) {
    return false
  }

  if (
    /^(oi|ola|sim|ok|obrigado|obrigada|segunda|terca|quarta|quinta|sexta|sabado|domingo)$/i.test(normalized) ||
    /preco|valor|telefone|whatsapp|email|horario|sabado|domingo|duvida|radiofrequencia|limpeza|procedimento|servico|agendar/.test(normalized)
  ) {
    return false
  }

  return text
    .split(/\s+/)
    .filter(Boolean)
    .length >= 2
}

function extractNameFromMessages(messages) {
  const userMessages =
    messages.filter(message =>
      message.role === 'user'
    )

  const allText =
    userMessages
      .map(message =>
        message.content
      )
      .join('\n')

  const explicit =
    allText.match(/(?:meu nome (?:e|é)|me chamo|sou|nome completo (?:e|é))\s+([A-Za-zÀ-ÿ' ]{5,80})/i)

  if (explicit?.[1] && isValidName(explicit[1])) {
    return explicit[1].trim()
  }

  for (let index = userMessages.length - 1; index >= 0; index -= 1) {
    const current =
      String(userMessages[index].content || '').trim()

    const withoutPhone =
      current
        .replace(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/g, '')
        .replace(/[,\-;:]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()

    if (isValidName(withoutPhone)) {
      return withoutPhone
    }
  }

  return ''
}

function extractCatalogItems(knowledgeBase) {
  const source =
    [
      knowledgeBase?.products,
      knowledgeBase?.services,
      knowledgeBase?.faq,
      knowledgeBase?.information
    ]
      .filter(Boolean)
      .join('\n')

  return source
    .split('\n')
    .map(line =>
      line
        .replace(/^\d+\.\s*/, '')
        .split('|')[0]
        .replace(/^(procedimento|servico|serviço|produto|nome):/i, '')
        .trim()
    )
    .filter(item =>
      item.length >= 4 &&
      item.length <= 70
    )
}

function extractInterestLabels(text, knowledgeBase) {
  const normalizedText =
    normalize(text)

  const catalogMatches =
    extractCatalogItems(knowledgeBase)
      .filter(item =>
        normalizedText.includes(normalize(item))
      )

  const fallback = []

  if (normalizedText.includes('limpeza de pele')) {
    fallback.push('Limpeza de Pele')
  }

  if (normalizedText.includes('radiofrequencia')) {
    fallback.push('Radiofrequencia')
  }

  return [
    ...new Set([
      ...catalogMatches,
      ...fallback
    ])
  ].filter(label =>
    ![
      'preco',
      'valor',
      'interesse',
      'agendamento',
      'consulta',
      'telefone',
      'whatsapp',
      'email'
    ].includes(normalize(label))
  )
}

function extractPreference(text) {
  const normalized =
    normalize(text)

  const date =
    normalized.match(/\b\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?\b/)?.[0] ||
    normalized.match(/\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)?.[0] ||
    ''

  const time =
    normalized.match(/\b\d{1,2}(?::\d{2}|h\d{0,2})\b/)?.[0] ||
    ''

  return [date, time]
    .filter(Boolean)
    .join(' ')
}

function classifyInterestStatus(text, interest) {
  const normalized =
    normalize(text)

  const interestText =
    normalize(interest)

  const aroundInterest =
    normalized.includes(interestText)
      ? normalized
      : ''

  if (
    /confirmad|finalizad|marcad|agendad|registrad/.test(aroundInterest) &&
    /agend|horario|data|confirm/.test(aroundInterest)
  ) {
    return 'agendamento registrado'
  }

  if (/preco|valor|quanto custa|faixa de preco/.test(aroundInterest)) {
    return 'consultou preco'
  }

  if (/interesse|quero|gostaria|agendar|marcar/.test(aroundInterest)) {
    return 'interessado'
  }

  return 'duvida respondida'
}

function buildSessionSummary(session, knowledgeBase) {
  const messages =
    session.messages || []

  const userText =
    messages
      .filter(message =>
        message.role === 'user'
      )
      .map(message =>
        message.content
      )
      .join('\n')

  const fullText =
    messages
      .map(message =>
        message.content
      )
      .join('\n')

  const interests =
    extractInterestLabels(
      fullText,
      knowledgeBase
    )
      .map(label => ({
        label,
        status:
          classifyInterestStatus(fullText, label)
      }))

  const phone =
    extractPhone(userText)

  const email =
    extractEmail(userText)

  const name =
    extractNameFromMessages(messages)

  const preference =
    extractPreference(userText)

  const lastRelevantMessage =
    [...messages]
      .reverse()
      .find(message =>
        message.role === 'user' &&
        !/^(sim|ok|obrigado|obrigada|oi|ola)$/i.test(normalize(message.content))
      )?.content || ''

  const hasLeadSignal =
    Boolean(
      phone ||
      name ||
      email ||
      preference ||
      interests.some(item =>
        ['agendamento registrado', 'interessado'].includes(item.status)
      )
    )

  return {
    id:
      session.id,
    createdAt:
      session.createdAt,
    name,
    phone,
    email,
    preference,
    interests,
    complete:
      Boolean(name && phone),
    status:
      name && phone
        ? 'lead capturado'
        : hasLeadSignal
          ? 'lead incompleto'
          : 'conversa',
    lastRelevantMessage,
    messages:
      messages.slice(-8)
  }
}

function buildDashboardInsights(sessionSummaries) {
  const opportunitiesByKey =
    new Map()

  sessionSummaries.forEach(summary => {
    summary.interests.forEach(interest => {
      const key =
        `${summary.id}-${normalize(interest.label)}`

      if (!opportunitiesByKey.has(key)) {
        opportunitiesByKey.set(key, {
          sessionId:
            summary.id,
          client:
            summary.name || 'Cliente sem nome',
          label:
            interest.label,
          status:
            interest.status,
          preference:
            summary.preference
        })
      }
    })
  })

  const opportunities =
    Array.from(
      opportunitiesByKey.values()
    )

  if (!opportunities.length) {
    return [
      {
        title:
          'Nenhuma oportunidade real detectada ainda',
        description:
          'Quando o cliente perguntar por um servico, preco ou agenda, o painel vai consolidar o interesse aqui.'
      }
    ]
  }

  return opportunities
    .slice(0, 6)
    .map(item => ({
      title:
        `${item.label} - ${item.status}`,
      description:
        `${item.client}${item.preference ? ` demonstrou preferencia para ${item.preference}` : ' demonstrou interesse ou tirou duvida relevante'}.`
    }))
}

async function routes(fastify) {

  fastify.get(
    '/agent-dashboard/:agentId',
    async (request, reply) => {
      const agentId =
        Number(request.params.agentId)

      if (
        !Number.isInteger(agentId) ||
        agentId <= 0
      ) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'agentId invalido.'
          })
      }

      const agent =
        await prisma.agent.findUnique({
          where: {
            id:
              agentId
          },
          include: {
            profile: true,
            knowledgeBase: true,
            personality: true
          }
        })

      if (!agent) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Agente nao encontrado.'
          })
      }

      const requesterCompanyId =
        Number(
          request.companyId ||
          request.user?.companyId ||
          request.headers['x-company-id'] ||
          request.query?.companyId ||
          0
        )

      if (
        requesterCompanyId &&
        Number(agent.companyId) !== requesterCompanyId
      ) {
        return reply
          .code(403)
          .send({
            success: false,
            error:
              'Agente nao pertence a este ambiente.'
          })
      }

      const sessions =
        await prisma.chatSession.findMany({
          where: {
            agentId
          },
          orderBy: {
            createdAt:
              'desc'
          },
          take:
            20,
          include: {
            messages: {
              orderBy: {
                createdAt:
                  'asc'
              }
            }
          }
        })

      const allMessages =
        sessions.flatMap(session =>
          session.messages
        )

      const rawLeads =
        await prisma.lead.findMany({
          where: {
            companyId:
              agent.companyId,
            OR: [
              {
                agentName:
                  agent.name
              },
              {
                companyName:
                  agent.profile?.companyName || ''
              }
            ]
          },
          orderBy: {
            createdAt:
              'desc'
          },
          take:
            50
        })

      const parsedStoredLeads =
        rawLeads.map(lead => ({
          id:
            lead.id,
          phone:
            lead.phone,
          createdAt:
            lead.createdAt,
          ...parseLeadMessage(
            lead.message
          )
        }))

      const sessionSummaries =
        sessions
          .map(session =>
            buildSessionSummary(
              session,
              agent.knowledgeBase
            )
          )

      const leadSummariesByKey =
        new Map()

      sessionSummaries
        .filter(summary =>
          summary.status !== 'conversa'
        )
        .forEach(summary => {
          const stored =
            parsedStoredLeads.find(lead =>
              String(lead.sessionId || '') === String(summary.id)
            ) || {}

          const merged = {
            ...stored,
            ...summary,
            id:
              stored.id || `session-${summary.id}`,
            phone:
              summary.phone || stored.phone || '',
            email:
              summary.email || stored.email || '',
            name:
              summary.name || stored.name || '',
            interests:
              summary.interests?.length
                ? summary.interests
                : stored.interests || [],
            preference:
              summary.preference ||
              [
                stored.preferredDate,
                stored.preferredTime
              ]
                .filter(Boolean)
                .join(' ')
          }

          const key =
            merged.phone ||
            merged.email ||
            `${summary.id}-${normalize(merged.name || '')}`

          if (!leadSummariesByKey.has(key)) {
            leadSummariesByKey.set(key, merged)
            return
          }

          const previous =
            leadSummariesByKey.get(key)

          leadSummariesByKey.set(key, {
            ...previous,
            ...merged,
            name:
              previous.name || merged.name,
            phone:
              previous.phone || merged.phone,
            email:
              previous.email || merged.email,
            interests: [
              ...previous.interests || [],
              ...merged.interests || []
            ].filter((item, index, list) =>
              list.findIndex(other =>
                normalize(other.label || other) ===
                normalize(item.label || item)
              ) === index
            ),
            preference:
              previous.preference || merged.preference
          })
        })

      const leadSummaries =
        Array.from(
          leadSummariesByKey.values()
        )

      const totalUserMessages =
        allMessages.filter(message =>
          message.role === 'user'
        ).length

      const totalAssistantMessages =
        allMessages.filter(message =>
          message.role === 'assistant'
        ).length

      const handoffSignals =
        allMessages.filter(message =>
          message.role === 'assistant' &&
          /humano|atendente|transfer/i.test(message.content)
        ).length

      const status =
        agent.status || 'online'

      const insights =
        buildDashboardInsights(
          sessionSummaries
        )

      return {
        success: true,
        agent: {
          id:
            agent.id,
          name:
            agent.name,
          role:
            agent.role,
          objective:
            agent.objective,
          status,
          companyName:
            agent.profile?.companyName,
          segment:
            agent.profile?.segment,
          description:
            agent.profile?.description
        },
        metrics: {
          sessions:
            sessions.length,
          messages:
            allMessages.length,
          userMessages:
            totalUserMessages,
          assistantMessages:
            totalAssistantMessages,
          leads:
            leadSummaries.length,
          opportunities:
            sessionSummaries.reduce((total, summary) => {
              const unique =
                new Set(
                  summary.interests.map(interest =>
                    normalize(interest.label)
                  )
                )

              return total + unique.size
            }, 0),
          handoffs:
            handoffSignals,
          knowledgeHealth:
            agent.knowledgeBase?.products
              ? 'Base cadastrada'
              : 'Base incompleta'
        },
        leads:
          leadSummaries,
        insights,
        conversations:
          sessionSummaries
      }
    }
  )

}

module.exports = routes
