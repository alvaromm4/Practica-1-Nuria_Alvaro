export default async function queryRoutes(fastify, opts) {
    
    fastify.get('/status', async (request, reply) => {
        return reply.send({ 
            status: 'ok', 
            service: 'ChefMind API', 
            version: '1.0.0', 
            uptime: process.uptime() 
        })
    })

    fastify.get('/docs', async (request, reply) => {
        return reply.send({
            name: "ChefMind API",
            description: "API de generación de recetas inteligentes",
            endpoints: {
                "/api/status": "GET - Estado del sistema (Público)",
                "/api/docs": "GET - Documentación de la API (Público)",
                "/api/auth/login": "POST - Autenticación JWT (Público)",
                "/api/chef/analyze": "POST - Analiza imagen y genera receta (Requiere JWT)",
                "/api/query": "POST - Consulta de texto (Requiere JWT)",
                "/api/stats": "GET - Estadísticas del usuario (Requiere JWT)",
                "/api/external": "POST - Interoperabilidad con otros grupos"
            }
        })
    })

    fastify.post('/query', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        const { question } = request.body || {}
        if (!question) {
            return reply.code(400).send({ error: 'Falta el parámetro "question" en el body' })
        }

        return reply.send({
            success: true,
            user: request.user.username,
            message: "Consulta recibida correctamente. Para analizar fotos, usa el endpoint /api/chef/analyze",
            echo: question
        })
    })
}