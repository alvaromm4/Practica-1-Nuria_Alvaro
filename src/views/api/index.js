import Fastify from 'fastify'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import config from 'config'
import connectDB from '../../plugins/db.js'
import authPlugin from '../../plugins/auth.js'
import authRoutes from './auth.js'
import queryRoutes from './query.js'
import statsRoutes from './stats.js'
import chefRoutes from './chef.js'
import externalRoutes from './external.js'
import { llmCall } from '../../models/ollama/index.js'
import historyRoutes from './history.js'
import { initTelegramBot } from '../../services/telegram.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const publicDir = path.join(__dirname, '../../..', 'public')

export async function startServer() {
    const fastify = Fastify({ disableRequestLogging: false, ignoreTrailingSlash: true })

    fastify.addContentTypeParser('application/json', { parseAs: 'string' }, function (req, body, done) {
        try { done(null, JSON.parse(body)) } catch (err) { done(err, undefined) }
    })

    await connectDB()
    await fastify.register(authPlugin)
    initTelegramBot();

    fastify.get('/', async (req, reply) => {
        const indexPath = path.join(publicDir, 'index.html')
        try { reply.type('text/html').send(fs.readFileSync(indexPath, 'utf-8')) } catch (e) { reply.status(404).send('404 Not found') }
    })
    fastify.get('/app.js', async (req, reply) => {
        const filePath = path.join(publicDir, 'app.js')
        try { reply.type('application/javascript').send(fs.readFileSync(filePath, 'utf-8')) } catch (e) { reply.status(404).send('404') }
    })
    fastify.get('/static/app.js', async (req, reply) => {
        const filePath = path.join(publicDir, 'app.js')
        try { reply.type('application/javascript').send(fs.readFileSync(filePath, 'utf-8')) } catch (e) { reply.status(404).send('404') }
    })
    fastify.get('/style.css', async (req, reply) => {
        const filePath = path.join(publicDir, 'style.css')
        try { reply.type('text/css').send(fs.readFileSync(filePath, 'utf-8')) } catch (e) { reply.status(404).send('404') }
    })
    fastify.get('/static/style.css', async (req, reply) => {
        const filePath = path.join(publicDir, 'style.css')
        try { reply.type('text/css').send(fs.readFileSync(filePath, 'utf-8')) } catch (e) { reply.status(404).send('404') }
    })
    fastify.get('/favicon.ico', async (req, reply) => { reply.status(204).send() })

    fastify.get('/llm', async (req, res) => {
        let msg = req.query.msg
        let respuesta = await llmCall(msg)
        res.send(respuesta)
    })

    await fastify.register(authRoutes, { prefix: '/api/auth' })
    await fastify.register(queryRoutes, { prefix: '/api' })
    await fastify.register(statsRoutes, { prefix: '/api' })
    await fastify.register(chefRoutes, { prefix: '/api/chef' })
    await fastify.register(externalRoutes, { prefix: '/api/external' })
    await fastify.register(historyRoutes, { prefix: '/api' })

    const port = config.get('server.port') || 3000

    try {
        await fastify.listen({ port , "host": '0.0.0.0'})
        console.log(`✅ Server running on port ${port}`)
    } catch (e) {
        console.error('Error Fastify:', e)
        process.exit(1)
    }
}