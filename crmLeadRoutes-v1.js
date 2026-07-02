const prisma = require('../lib/prisma')

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

async function resolveCompanyId(request) {
  if (request.companyId) {
    return Number(request.companyId)
  }

  if (request.user?.companyId) {
    return Number(request.user.companyId)
  }

  if (typeof request.jwtVerify === 'function') {
    try {
      await request.jwtVerify()

      if (request.user?.companyId) {
        return Number(request.user.companyId)
      }
    } catch {}
  }

  return Number(
    request.headers['x-company-id'] ||
      request.query?.companyId ||
      0
  )
}

function safeJson(value) {
  if (!value) {
    return {}
  }

  if (typeof value === 'object') {
    return value
  }

  try {
    const parsed = JSON.parse(value)

    return parsed && typeof parsed === 'object'
      ? parsed
      : {}
  } catch {
    return {}
  }
}

function extractPhone(text) {
  const match = String(text || '').match(
    /(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/
  )

  return match
    ? match[0].replace(/\D/g, '')
    : ''
}

function extractEmail(text) {
  const match = String(text || '').match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  )

  return match?.[0] || ''
}

function isValidName(value) {
  const text = String(value || '').trim()
  const normalized = normalize(text)

  if (
    !text ||
    text.length < 5 ||
    text.length > 80 ||
    /\d/.test(text)
  ) {
    return false
  }

  if (
    /^(oi|ola|sim|ok|obrigado|obrigada|preco|valor|segunda|terca|quarta|quinta|sexta|sabado|domingo)$/i.test(normalized) ||
    /preco|valor|telefone|whatsapp|email|horario|duvida|procedimento|servico|agendar|cotacao|orcamento/.test(normalized)
  ) {
    return false
  }

  return text.split(/\s+/).filter(Boolean).length >= 2
}

function extractName(text) {
  const source = String(text || '')

  const explicit = source.match(
    /(?:meu nome (?:e|eh|é)|me chamo|sou|nome completo (?:e|eh|é))\s+([A-Za-zÀ-ÿ' ]{5,80})/i
  )

  if (explicit?.[1] && isValidName(explicit[1])) {
    return explicit[1].trim()
  }

  const candidates = source
    .split(/[\n,;|]+/)
    .map(part =>
      part
        .replace(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/g, '')
        .replace(/[^\wÀ-ÿ' ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(isValidName)

  return candidates[0] || ''
}

function extractPreference(text) {
  const source = normalize(text)

  const date =
    source.match(/\b\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?\b/)?.[0] ||
    source.match(/\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)?.[0] ||
    ''

  const time =
    source.match(/\b\d{1,2}(?::\d{2}|h\d{0,2})\b/)?.[0] ||
    ''

  return [date, time].filter(Boolean).join(' ')
}

function parseLeadPayload(lead) {
  const parsed = safeJson(lead.message)
  const raw = String(lead.message || '')
  const text = [
    raw,
    parsed.name,
    parsed.phone,
    parsed.email,
    parsed.interest,
    parsed.interests,
    parsed.preference,
    parsed.lastUserMessage,
    parsed.summary
  ]
    .filter(Boolean)
    .join('\n')

  const interests = [
    parsed.interest,
    ...(Array.isArray(parsed.interests) ? parsed.interests : [])
  ]
    .flatMap(item =>
      String(item || '')
        .split(/[,;|]+/)
        .map(part => part.trim())
    )
    .filter(Boolean)

  const phone =
    parsed.phone ||
    lead.phone ||
    extractPhone(text)

  const email =
    parsed.email ||
    extractEmail(text)

  const name =
    parsed.name ||
    extractName(text)

  const preference =
    parsed.preference ||
    extractPreference(text)

  const status =
    parsed.crmStatus ||
    parsed.status ||
    (name && phone
      ? 'novo'
      : 'incompleto')

  return {
    raw,
    parsed,
    name,
    phone,
    email,
    preference,
    interests: [...new Set(interests)],
    lastMessage:
      parsed.lastUserMessage ||
      parsed.summary ||
      raw.slice(0, 180),
    status,
    notes:
      parsed.crmNotes || '',
    updatedAt:
      parsed.crmUpdatedAt || null
  }
}

function mergeLeadGroup(items) {
  const first = items[0]
  const parsedItems = items.map(item => item.payload)

  return {
    id: first.id,
    ids: items.map(item => item.id),
    createdAt: first.createdAt,
    updatedAt:
      parsedItems.find(item => item.updatedAt)?.updatedAt ||
      first.createdAt,
    agentName: first.agentName,
    companyName: first.companyName,
    segment: first.segment,
    name:
      parsedItems.find(item => item.name)?.name ||
      'Cliente sem nome informado',
    phone:
      parsedItems.find(item => item.phone)?.phone ||
      '',
    email:
      parsedItems.find(item => item.email)?.email ||
      '',
    preference:
      parsedItems.find(item => item.preference)?.preference ||
      '',
    status:
      parsedItems.find(item =>
        item.status && item.status !== 'incompleto'
      )?.status ||
      'incompleto',
    notes:
      parsedItems.find(item => item.notes)?.notes ||
      '',
    interests: [
      ...new Set(
        parsedItems.flatMap(item => item.interests || [])
      )
    ],
    lastMessage:
      parsedItems.find(item => item.lastMessage)?.lastMessage ||
      '',
    sourceCount:
      items.length
  }
}

function statusBucket(status) {
  const normalized = normalize(status)

  if (/finalizad|concluid|perdido/.test(normalized)) {
    return 'finalizado'
  }

  if (/humano|transfer/.test(normalized)) {
    return 'precisa_humano'
  }

  if (/agend|registrad|confirm/.test(normalized)) {
    return 'agendado'
  }

  if (/incomplet/.test(normalized)) {
    return 'incompleto'
  }

  return 'novo'
}

async function routes(fastify) {
  fastify.get('/crm/leads', async (request, reply) => {
    const companyId = await resolveCompanyId(request)

    if (!companyId) {
      return reply.code(401).send({
        success: false,
        error: 'Acesso nao autenticado.'
      })
    }

    const agentId = Number(request.query?.agentId || 0)

    const where = {
      companyId
    }

    if (agentId > 0) {
      const agent = await prisma.agent.findFirst({
        where: {
          id: agentId,
          companyId
        }
      })

      if (!agent) {
        return reply.code(404).send({
          success: false,
          error: 'Agente nao encontrado neste ambiente.'
        })
      }

      where.agentName = agent.name
    }

    const storedLeads = await prisma.lead.findMany({
      where,
      orderBy: {
        createdAt: 'desc'
      },
      take: 200
    })

    const grouped = new Map()

    for (const lead of storedLeads) {
      const payload = parseLeadPayload(lead)
      const groupKey =
        payload.phone ||
        payload.email ||
        `${lead.agentName || 'agent'}-${payload.name || lead.id}`

      const existing = grouped.get(groupKey) || []

      existing.push({
        ...lead,
        payload
      })

      grouped.set(groupKey, existing)
    }

    const leads = [...grouped.values()]
      .map(mergeLeadGroup)
      .map(lead => ({
        ...lead,
        bucket: statusBucket(lead.status)
      }))

    const summary = leads.reduce(
      (acc, lead) => {
        acc.total += 1
        acc[lead.bucket] = (acc[lead.bucket] || 0) + 1
        return acc
      },
      {
        total: 0,
        novo: 0,
        agendado: 0,
        precisa_humano: 0,
        incompleto: 0,
        finalizado: 0
      }
    )

    return {
      success: true,
      summary,
      leads
    }
  })

  fastify.patch('/crm/leads/:leadId/status', async (request, reply) => {
    const companyId = await resolveCompanyId(request)
    const leadId = Number(request.params.leadId)

    if (!companyId) {
      return reply.code(401).send({
        success: false,
        error: 'Acesso nao autenticado.'
      })
    }

    if (!Number.isInteger(leadId) || leadId <= 0) {
      return reply.code(400).send({
        success: false,
        error: 'leadId invalido.'
      })
    }

    const lead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        companyId
      }
    })

    if (!lead) {
      return reply.code(404).send({
        success: false,
        error: 'Lead nao encontrado neste ambiente.'
      })
    }

    const parsed = safeJson(lead.message)
    const body = request.body || {}

    const allowed = [
      'novo',
      'agendado',
      'precisa_humano',
      'incompleto',
      'finalizado',
      'perdido'
    ]

    const status = allowed.includes(body.status)
      ? body.status
      : 'novo'

    const updatedMessage = {
      ...parsed,
      originalMessage:
        typeof lead.message === 'string' &&
        !lead.message.trim().startsWith('{')
          ? lead.message
          : parsed.originalMessage,
      crmStatus: status,
      crmNotes: String(body.notes || '').slice(0, 1000),
      crmUpdatedAt: new Date().toISOString()
    }

    const updated = await prisma.lead.update({
      where: {
        id: lead.id
      },
      data: {
        message: JSON.stringify(updatedMessage)
      }
    })

    return {
      success: true,
      lead: {
        id: updated.id,
        status,
        notes: updatedMessage.crmNotes
      }
    }
  })
}

module.exports = routes
