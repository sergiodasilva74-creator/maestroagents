const prisma =
  require('../lib/prisma')

function cleanUpdate(data) {
  return Object.fromEntries(
    Object.entries(data || {})
      .filter(([, value]) =>
        value !== undefined
      )
  )
}

async function routes(fastify) {

  fastify.get(
    '/employee/:id',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      const employee =
        await prisma.agent.findUnique({
          where: {
            id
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

      if (!employee) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario nao encontrado.'
          })
      }

      return employee
    }
  )

  fastify.patch(
    '/employee/:id',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      const {
        name,
        role,
        objective,
        status,
        companyName,
        segment,
        description,
        phone,
        email,
        website,
        personalityStyle,
        personalityBehavior,
        customInstructions
      } = request.body || {}

      const agent =
        await prisma.agent.findUnique({
          where: {
            id
          }
        })

      if (!agent) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario nao encontrado.'
          })
      }

      const updated =
        await prisma.$transaction(async tx => {
          const nextAgent =
            await tx.agent.update({
              where: {
                id
              },
              data:
                cleanUpdate({
                  name,
                  role,
                  objective,
                  status
                })
            })

          await tx.agentProfile.upsert({
            where: {
              agentId:
                id
            },
            update:
              cleanUpdate({
                companyName,
                segment,
                description,
                phone,
                email,
                website
              }),
            create: {
              agentId:
                id,
              companyName:
                companyName || 'Empresa',
              segment:
                segment || null,
              description:
                description || null,
              phone:
                phone || null,
              email:
                email || null,
              website:
                website || null
            }
          })

          await tx.agentPersonality.upsert({
            where: {
              agentId:
                id
            },
            update:
              cleanUpdate({
                style:
                  personalityStyle,
                behavior:
                  personalityBehavior,
                customInstructions
              }),
            create: {
              agentId:
                id,
              style:
                personalityStyle || 'Consultivo',
              behavior:
                personalityBehavior || null,
              customInstructions:
                customInstructions || null
            }
          })

          return nextAgent
        })

      return {
        success: true,
        agent:
          updated
      }
    }
  )

  fastify.delete(
    '/employee/:id',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      const agent =
        await prisma.agent.findUnique({
          where: {
            id
          }
        })

      if (!agent) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario nao encontrado.'
          })
      }

      await prisma.$transaction(async tx => {
        await tx.chatMessage.deleteMany({
          where: {
            session: {
              agentId:
                id
            }
          }
        })

        await tx.chatSession.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentKnowledgeBase.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentKnowledge.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentPersonality.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentProfile.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentSchedule.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentProduct.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentService.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentFaq.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.agentHandoffRule.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await tx.lead.deleteMany({
          where: {
            companyId:
              agent.companyId,
            agentName:
              agent.name
          }
        })

        await tx.agent.delete({
          where: {
            id
          }
        })
      })

      return {
        success: true
      }
    }
  )

}

module.exports = routes
