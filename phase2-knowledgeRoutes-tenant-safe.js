const prisma =
  require('../lib/prisma')

const XLSX =
  require('xlsx')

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

async function assertAgentAccess(request, reply, agentId) {
  if (!Number.isInteger(agentId) || agentId <= 0) {
    reply.code(400)
    return {
      error:
        'agentId invalido.'
    }
  }

  const companyId =
    await getRequestCompanyId(request)

  const agent =
    await prisma.agent.findUnique({
      where: {
        id:
          agentId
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

async function streamToBuffer(stream) {
  const chunks = []

  for await (const chunk of stream) {
    chunks.push(chunk)
  }

  return Buffer.concat(chunks)
}

function cleanCell(value) {
  if (value === null || value === undefined) {
    return ''
  }

  return String(value)
    .replace(/\s+/g, ' ')
    .trim()
}

function sheetRowsToText(rows) {
  if (!rows.length) {
    return ''
  }

  const headers =
    rows[0].map(cleanCell)

  const bodyRows =
    rows
      .slice(1)
      .filter(row =>
        row.some(cell =>
          cleanCell(cell)
        )
      )

  if (!bodyRows.length) {
    return rows
      .map(row =>
        row
          .map(cleanCell)
          .filter(Boolean)
          .join(' | ')
      )
      .filter(Boolean)
      .join('\n')
  }

  return bodyRows
    .map((row, index) => {
      const columns =
        row
          .map((cell, cellIndex) => {
            const value =
              cleanCell(cell)

            if (!value) {
              return ''
            }

            const header =
              headers[cellIndex] ||
              `Coluna ${cellIndex + 1}`

            return `${header}: ${value}`
          })
          .filter(Boolean)

      if (!columns.length) {
        return ''
      }

      return `${index + 1}. ${columns.join(' | ')}`
    })
    .filter(Boolean)
    .join('\n')
}

function parseSpreadsheet(buffer) {
  const workbook =
    XLSX.read(buffer, {
      type: 'buffer',
      raw: false,
      cellDates: false
    })

  const chunks = []

  workbook.SheetNames.forEach(sheetName => {
    const sheet =
      workbook.Sheets[sheetName]

    const rows =
      XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: ''
      })

    const text =
      sheetRowsToText(rows)

    if (text) {
      chunks.push(
        `Aba: ${sheetName}\n${text}`
      )
    }
  })

  return chunks.join('\n\n')
}

async function parsePdf(buffer) {
  try {
    const pdfParse =
      require('pdf-parse')

    const parsed =
      await pdfParse(buffer)

    return cleanCell(parsed.text)
  } catch {
    return ''
  }
}

async function extractTextFromFile(file) {
  const buffer =
    await streamToBuffer(file.file)

  const fileName =
    file.filename || 'arquivo'

  const extension =
    fileName
      .split('.')
      .pop()
      .toLowerCase()

  if (['xlsx', 'xls', 'csv'].includes(extension)) {
    return parseSpreadsheet(buffer)
  }

  if (['txt', 'md'].includes(extension)) {
    return buffer.toString('utf8')
  }

  if (extension === 'pdf') {
    return await parsePdf(buffer)
  }

  return ''
}

async function routes(fastify) {
  fastify.get(
    '/knowledge/:agentId',
    async (request, reply) => {
      const agentId =
        Number(request.params.agentId)

      const access =
        await assertAgentAccess(
          request,
          reply,
          agentId
        )

      if (access.error) {
        return {
          success: false,
          error:
            access.error
        }
      }

      return await prisma.agentKnowledgeBase.findUnique({
        where: {
          agentId
        }
      })
    }
  )

  fastify.post(
    '/knowledge/:agentId',
    async (request, reply) => {
      const agentId =
        Number(request.params.agentId)

      const access =
        await assertAgentAccess(
          request,
          reply,
          agentId
        )

      if (access.error) {
        return {
          success: false,
          error:
            access.error
        }
      }

      const {
        products,
        faq,
        information,
        links
      } = request.body || {}

      const knowledge =
        await prisma.agentKnowledgeBase.upsert({
          where: {
            agentId
          },
          update: {
            products,
            faq,
            information,
            links
          },
          create: {
            agentId,
            products,
            faq,
            information,
            links
          }
        })

      return {
        success: true,
        knowledge
      }
    }
  )

  fastify.post(
    '/knowledge/extract-file',
    async (request, reply) => {
      const file =
        await request.file()

      if (!file) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Arquivo nao enviado.'
          })
      }

      const text =
        await extractTextFromFile(file)

      if (!text) {
        return reply
          .code(400)
          .send({
            success: false,
            fileName:
              file.filename,
            error:
              'Nao consegui extrair texto deste arquivo. Use Excel, CSV, TXT ou PDF com texto selecionavel.'
          })
      }

      return {
        success: true,
        fileName:
          file.filename,
        extractedText:
          text.slice(0, 20000)
      }
    }
  )
}

module.exports = routes
