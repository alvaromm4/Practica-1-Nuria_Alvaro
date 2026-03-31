import Interaction from '../../models/interaction.js'

export default async function historyRoutes(fastify, opts) {
    
    fastify.get('/history', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        try {
            const userHistory = await Interaction.find({ userId: request.user.userid })
                                               .sort({ createdAt: -1 }) 
                                               .limit(20); 

            return reply.send({
                success: true,
                user: request.user.username,
                count: userHistory.length,
                history: userHistory
            })
        } catch (error) {
            console.error('Error al obtener historial:', error.message)
            return reply.code(500).send({ error: 'Fallo al recuperar el historial del usuario' })
        }
    })
}