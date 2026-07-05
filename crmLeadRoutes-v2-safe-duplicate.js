const prisma = require('../lib/prisma')

function hasRegisteredRoute(fastify, method, url) {
  if (typeof fastify.hasRoute !== 'function') {
    return false
  }

  try {
    return fastify.hasRoute({ method, url })
  } catch (err) {
    try {
      return fastify.hasRoute(method, url)
    } catch (innerErr) {
      return false
    }
  }
}

async function requireTenant(request, reply) {
  try {
    await request.jwtVerify()
  } catch (err) {
    reply.code(401).send({
      success: false,
      error: 'Login obrigatorio.'
    })
    return null
  }

  const companyId = Number(
    request.user?.companyId ||
    request.headers['x-company-id'] ||
    request.query?.companyId
  )

  if (!companyId) {
    reply.code(403).send({
      success: false,
      error: 'Empresa nao identificada no token.'
    })
    return null
  }

  return {
    userId: request.user?.id ? Number(request.user.id) : null,
    companyId
  }
}

function normalizeText(value) {
  return String(value || '').trim()
}

function splitInterestText(text) {
  return normalizeText(text)
    .split(/[,;\n|]+/)
    .map(item => item.trim())
    .filter(Boolean)
}

function inferLeadStatus(lead) {
  const message = normalizeText(lead.message).toLowerCase()
  const phone = normalizeText(lead.phone)

  if (!phone) {
    return 'incompleto'
  }

  if (
    message.includes('agend') ||
    message.includes('marcar') ||
    message.includes('horario') ||
    message.includes('horário')
  ) {
    return 'agendamento'
  }

  if (
    message.includes('preco') ||
    message.includes('preço') ||
    message.includes('valor') ||
    message.includes('cotacao') ||
    message.includes('cotação')
  ) {
    return 'cotacao'
  }

  return 'novo'
}

function parseLeadSummary(lead) {
  const message = normalizeText(lead.message)
  const phone = normalizeText(lead.phone)
  const possibleName = normalizeText(message)
    .split(/[,|-]/)[0]
    .replace(/\d+/g, '')
    .trim()

  const name =
    possibleName &&
    possibleName.length >= 3 &&
    !/^(oi|ola|olá|sim|nao|não|quero|gostaria|tenho|preco|preço)$/i.test(possibleName)
      ? possibleName
      : null

  const interests = []
  const rawInterests = splitInterestText(message)

  for (const item of rawInterests) {
    if (
      /\d{8,}/.test(item) ||
      /^[a-z]+ [a-z]+$/i.test(item) ||
      /^(sim|ok|obrigado|obrigada|oi|ola|olá)$/i.test(item)
    ) {
      continue
    }

    interests.push(item)
  }

  return {
    id: lead.id,
    name,
    phone,
    email: null,
    companyName: lead.companyName,
    agentName: lead.agentName,
    segment: lead.segment,
    status: inferLeadStatus(lead),
    interests: interests.slice(0, 5),
    summary: message,
    createdAt: lead.createdAt
  }
}

async function routes(fastify) {
  if (!hasRegisteredRoute(fastify, 'GET', '/crm/leads')) {
    fastify.get('/crm/leads', async (request, reply) => {
      const tenant = await requireTenant(request, reply)
      if (!tenant) return reply

      const leads = await prisma.lead.findMany({
        where: {
          companyId: tenant.companyId
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 300
      })

      const normalized = leads.map(parseLeadSummary)

      return {
        success: true,
        leads: normalized,
        total: normalized.length
      }
    })
  } else if (fastify.log && typeof fastify.log.warn === 'function') {
    fastify.log.warn(
      'Rota GET /crm/leads ja registrada. crmLeadRoutes pulou o registro para evitar queda da API.'
    )
  }

  if (!hasRegisteredRoute(fastify, 'PATCH', '/crm/leads/:leadId/status')) {
    fastify.patch('/crm/leads/:leadId/status', async (request, reply) => {
      const tenant = await requireTenant(request, reply)
      if (!tenant) return reply

      const leadId = Number(request.params.leadId)
      const status = normalizeText(request.body?.status)

      if (!leadId || !status) {
        return reply.code(400).send({
          success: false,
          error: 'leadId e status sao obrigatorios.'
        })
      }

      const lead = await prisma.lead.findFirst({
        where: {
          id: leadId,
          companyId: tenant.companyId
        }
      })

      if (!lead) {
        return reply.code(404).send({
          success: false,
          error: 'Lead nao encontrado neste ambiente.'
        })
      }

      return {
        success: true,
        message:
          'Status recebido. A tabela Lead atual ainda nao possui coluna status; o CRM exibira o status inferido ate a proxima migracao.',
        lead: parseLeadSummary(lead),
        requestedStatus: status
      }
    })
  } else if (fastify.log && typeof fastify.log.warn === 'function') {
    fastify.log.warn(
      'Rota PATCH /crm/leads/:leadId/status ja registrada. crmLeadRoutes pulou o registro para evitar duplicidade.'
    )
  }
}

module.exports = routes
