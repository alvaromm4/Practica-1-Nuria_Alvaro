import bcrypt from 'bcryptjs'
import User from '../../models/user.js'

export default async function authRoutes(fastify, opts) {
    fastify.post('/register', async (request, reply) => {
        const { username, email, password } = request.body || {}
        if (!username || !email || !password) {
            return reply.code(400).send({ error: 'Missing fields' })
        }
        const existing = await User.findOne({ $or: [{ username }, { email }] })
        if (existing) return reply.code(409).send({ error: 'User exists' })

        const salt = await bcrypt.genSalt(10)
        const hash = await bcrypt.hash(password, salt)

        const user = new User({ username, email, password: hash })
        await user.save()
        
        return reply.code(201).send({ message: "Usuario creado exitosamente" })
    })

    fastify.post('/login', async (request, reply) => {
        const { username, password } = request.body || {}
        if (!username || !password) return reply.code(400).send({ error: 'Missing fields' })

        const user = await User.findOne({ $or: [{ username }, { email: username }] })
        if (!user) return reply.code(401).send({ error: 'Invalid credentials' })

        const ok = await bcrypt.compare(password, user.password)
        if (!ok) return reply.code(401).send({ error: 'Invalid credentials' })

        const token = fastify.jwt.sign({ userid: user._id.toString(), username: user.username }, { expiresIn: '24h' })
        
        return reply.send({ 
            token, 
            user: { username: user.username, email: user.email } 
        })
    })

    fastify.get('/verify', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        return reply.send({ valid: true, user: request.user })
    })

    fastify.post('/logout', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        return reply.send({ message: "Sesión cerrada" })
    })
}