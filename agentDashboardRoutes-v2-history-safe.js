const prisma =
  require('../lib/prisma')

const {
  parseLeadMessage,
  buildInsights
} = require('../services/customerMonitorService')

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

      const leads =
        await prisma.lead.findMany({
          where: {
            companyId:
              agent.companyId
          },
          orderBy: {
            createdAt:
              'desc'
          },
          take:
            50
        })

      const companyName =
        agent.profile?.companyName || ''

      const relatedLeads =
        leads.filter(lead =>
          lead.agentName === agent.name ||
          lead.companyName === companyName ||
          !lead.agentName
        )

      const parsedLeads =
        relatedLeads.map(lead => ({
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
        buildInsights({
          messages:
            allMessages,
          leads,
          qualifiedLeads:
            relatedLeads,
          knowledgeBase:
            agent.knowledgeBase
        })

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
            parsedLeads.length,
          handoffs:
            handoffSignals,
          knowledgeHealth:
            agent.knowledgeBase?.products
              ? 'Base cadastrada'
              : 'Base incompleta'
        },
        leads:
          parsedLeads,
        insights,
        conversations:
          sessions.map(session => ({
            id:
              session.id,
            createdAt:
              session.createdAt,
            messages:
              session.messages.slice(-8)
          }))
      }
    }
  )

}

module.exports = routes
