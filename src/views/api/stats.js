export default async function statsRoutes(fastify, opts) {
    
    fastify.get('/stats', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        
        return reply.send({
            user: request.user.username,
            stats: {
                recetasGeneradas: Math.floor(Math.random() * 20) + 1,
                ingredientesDescubiertos: 42,
                ultimaConexion: new Date().toISOString()
            }
        })
    })
}