import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'
import config from 'config'

export default fp(async (fastify, opts) => {
    const secret = config.get('auth.jwtSecret')
    fastify.register(fastifyJwt, { secret })

    fastify.decorate('authenticate', async function (request, reply) {
        try {
            await request.jwtVerify()
        } catch (err) {
            reply.code(401).send({ error: 'Unauthorized' })
        }
    })
})
