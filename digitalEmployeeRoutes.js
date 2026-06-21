const prisma =
  require('../lib/prisma')

function asText(value) {
  if (Array.isArray(value)) {
    return value
      .filter(Boolean)
      .join('\n')
  }

  if (
    value &&
    typeof value === 'object'
  ) {
    return JSON.stringify(value, null, 2)
  }

  return value || ''
}

function normalizeProducts(products) {
  if (!Array.isArray(products)) {
    return []
  }

  return products
    .filter(Boolean)
    .map(product => {
      if (typeof product === 'string') {
        return {
          name: product,
          description: '',
          category: null,
          price: 0,
          duration: null
        }
      }

      return {
        name:
          product.name || 'Produto ou servico',

        description:
          product.description || null,

        category:
          product.category || null,

        price:
          Number(product.price || 0),

        duration:
          product.duration || null
      }
    })
}

function normalizeFaq(faq) {
  if (!Array.isArray(faq)) {
    return []
  }

  return faq
    .filter(Boolean)
    .map(item => {
      if (typeof item === 'string') {
        return {
          question: 'FAQ',
          answer: item
        }
      }

      return {
        question:
          item.question || 'FAQ',

        answer:
          item.answer || ''
      }
    })
}

function normalizeHandoffRules(rules) {
  if (!Array.isArray(rules)) {
    return []
  }

  return rules
    .filter(Boolean)
    .map(rule => {
      if (typeof rule === 'string') {
        return {
          trigger: rule,
          action:
            'Transferir para atendimento humano.'
        }
      }

      return {
        trigger:
          rule.trigger || 'Solicitacao de humano',

        action:
          rule.action || 'Transferir para atendimento humano.'
      }
    })
}

async function routes(fastify) {

  fastify.post(
    '/digital-employee',
    async (request, reply) => {

      const {
        companyId,
        companyName,
        segment,
        description,
        phone,
        email,
        website,
        agentName,
        role,
        objective,
        schedules = [],
        products = [],
        services = [],
        faqs = [],
        handoffRules = [],
        personality = {},
        knowledgeBase = {},
        dna = null
      } = request.body || {}

      if (!companyId) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'companyId e obrigatorio.'
          })
      }

      if (!agentName || !role) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'agentName e role sao obrigatorios.'
          })
      }

      const companyContext =
        dna?.companyContext || {}

      const finalKnowledgeBase =
        dna?.knowledgeBase ||
        knowledgeBase ||
        {}

      const finalPersonality = {
        style:
          dna?.personality ||
          personality.style ||
          'Consultiva',

        behavior:
          personality.behavior ||
          'Atender com clareza, cordialidade e foco em resolver a necessidade do cliente.',

        customInstructions:
          [
            personality.customInstructions,
            dna?.rules
              ? `Regras do DNA:\n${asText(dna.rules)}`
              : ''
          ]
            .filter(Boolean)
            .join('\n\n')
      }

      const finalProducts =
        normalizeProducts(
          products.length
            ? products
            : finalKnowledgeBase.products || []
        )

      const finalFaqs =
        normalizeFaq(
          faqs.length
            ? faqs
            : finalKnowledgeBase.faq || []
        )

      const finalHandoffRules =
        normalizeHandoffRules(
          handoffRules.length
            ? handoffRules
            : finalKnowledgeBase.handoffRules || []
        )

      const agent =
        await prisma.agent.create({

          data: {

            name:
              agentName,

            role,

            objective:
              objective ||
              companyContext.objective ||
              'Atendimento ao cliente',

            status:
              'online',

            companyId:
              Number(companyId),

            prompt:
              dna
                ? JSON.stringify(dna, null, 2)
                : null

          }

        })

      await prisma.agentProfile.create({

        data: {

          agentId:
            agent.id,

          companyName:
            companyName ||
            companyContext.companyName ||
            'Empresa',

          segment:
            segment ||
            companyContext.segment ||
            'Geral',

          description:
            description ||
            companyContext.description ||
            '',

          phone:
            phone || null,

          email:
            email || null,

          website:
            website || null

        }

      })

      await prisma.agentPersonality.create({

        data: {

          agentId:
            agent.id,

          style:
            finalPersonality.style,

          behavior:
            finalPersonality.behavior,

          customInstructions:
            finalPersonality.customInstructions

        }

      })

      await prisma.agentKnowledgeBase.create({

        data: {

          agentId:
            agent.id,

          products:
            asText(finalKnowledgeBase.products),

          faq:
            asText(finalKnowledgeBase.faq),

          information:
            [
              asText(finalKnowledgeBase.mustKnow),
              dna
                ? `DNA completo:\n${JSON.stringify(dna, null, 2)}`
                : ''
            ]
              .filter(Boolean)
              .join('\n\n'),

          links:
            asText(finalKnowledgeBase.links)

        }

      })

      for (const schedule of schedules) {
        await prisma.agentSchedule.create({

          data: {

            agentId:
              agent.id,

            dayOfWeek:
              schedule.dayOfWeek,

            startHour:
              schedule.startHour,

            endHour:
              schedule.endHour

          }

        })
      }

      for (const product of finalProducts) {
        await prisma.agentProduct.create({

          data: {

            agentId:
              agent.id,

            name:
              product.name,

            description:
              product.description,

            category:
              product.category,

            price:
              product.price,

            duration:
              product.duration

          }

        })
      }

      for (const service of services) {
        await prisma.agentService.create({

          data: {

            agentId:
              agent.id,

            name:
              service.name,

            description:
              service.description || null,

            price:
              service.price
                ? Number(service.price)
                : null,

            duration:
              service.duration || null

          }

        })
      }

      for (const faq of finalFaqs) {
        await prisma.agentFaq.create({

          data: {

            agentId:
              agent.id,

            question:
              faq.question,

            answer:
              faq.answer

          }

        })
      }

      for (const rule of finalHandoffRules) {
        await prisma.agentHandoffRule.create({

          data: {

            agentId:
              agent.id,

            trigger:
              rule.trigger,

            action:
              rule.action

          }

        })
      }

      return {

        success: true,

        agentId:
          agent.id,

        agent

      }

    }
  )

}

module.exports = routes
