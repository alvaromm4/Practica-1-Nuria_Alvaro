import { generateRecipe } from '../../models/ollama/index.js'
import { getWeather, recommendDishType } from '../../services/weather.js'

export default async function externalRoutes(fastify, opts) {
    fastify.post('/', async (request, reply) => {
        try {
            const payload = request.body || {}
            const { systemId, credentials, ingredients, location, context } = payload

            if (!systemId || !credentials) {
                return reply.code(400).send({ error: 'Faltan credenciales o systemId' })
            }

            if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
                return reply.code(400).send({ error: 'Lista de ingredientes inválida o vacía' })
            }

            console.log(`📡 [EXTERNAL API] Petición recibida de: ${systemId}`)
            console.log(`🛒 [EXTERNAL API] Ingredientes:`, ingredients)

            let dishType = context || 'moderado';
            let weatherInfo = null;

            if (!context && location) {
                try {
                    const [lat, lon] = location.split(',');
                    if (lat && lon) {
                        console.log(`🌦️ [EXTERNAL API] Calculando clima para lat:${lat} lon:${lon}`);
                        const wResult = await getWeather(parseFloat(lat), parseFloat(lon));
                        if (!wResult.fallback) {
                            dishType = recommendDishType(wResult);
                            weatherInfo = wResult; 
                        }
                    }
                } catch (e) { console.log('Error calculando clima externo:', e.message); }
            }

            const recipe = await generateRecipe(ingredients, dishType)

            return reply.code(200).send({
                provider: "ChefMind (Tu Nombre)",
                success: true,
                systemId,
                timestamp: new Date().toISOString(),
                context_applied: dishType,
                weather_detected: weatherInfo,
                recipe: recipe 
            })
            
        } catch (err) {
            console.error('External API error:', err.message)
            return reply.code(500).send({
                error: 'Error interno en el servidor LLM',
                details: err.message
            })
        }
    })

    fastify.get('/health', async (request, reply) => {
        return reply.send({
            status: 'ok',
            service: 'ChefMind Interoperability API',
            version: '2.0',
            timestamp: new Date().toISOString()
        })
    })

    fastify.post('/register', async (request, reply) => {
        try {
            const { systemName, contactEmail } = request.body || {}

            if (!systemName || !contactEmail) {
                return reply.code(400).send({ error: 'Missing systemName or contactEmail' })
            }

            const partnerId = `partner_${Date.now()}`
            console.log(`✅ New partner registered: ${systemName}`)

            return reply.code(201).send({
                success: true,
                partnerId,
                message: 'Partner registered successfully',
                instructions: {
                    endpoint: '/api/external',
                    method: 'POST',
                    requiredFields: ['systemId', 'credentials', 'ingredients'],
                    examplePayload: {
                        systemId: partnerId,
                        credentials: 'tu-clave-aqui',
                        ingredients: ['tomate', 'albahaca', 'mozzarella'],
                        location: '40.7128,-74.0060'
                    }
                }
            })
        } catch (err) {
            console.error('Partner registration error:', err.message)
            return reply.code(500).send({ error: 'Failed to register partner' })
        }
    })
}