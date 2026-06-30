async function requireAuth(request, reply) {
  try {
    await request.jwtVerify()

    if (!request.user || !request.user.companyId) {
      return reply.status(401).send({
        error: 'Usuario sem empresa vinculada.'
      })
    }

    request.companyId = Number(request.user.companyId)
    request.userId = Number(request.user.id)
  } catch (error) {
    return reply.status(401).send({
      error: 'Sessao invalida ou expirada.'
    })
  }
}

function getCompanyId(request, fallbackCompanyId = 1) {
  if (request.companyId) return Number(request.companyId)

  if (request.user && request.user.companyId) {
    return Number(request.user.companyId)
  }

  const headerCompanyId = request.headers['x-company-id']

  if (headerCompanyId) {
    return Number(headerCompanyId)
  }

  return Number(fallbackCompanyId)
}

module.exports = {
  requireAuth,
  getCompanyId
}
