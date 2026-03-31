import { getIngredientsFromImage, generateRecipe } from '../../models/ollama/index.js'
import { getRecipesFromIngredients, getRecipeDetails } from '../../services/spoonacular.js' 
import { getCoordinates, findNearbyShops } from '../../services/maps.js'
import { getWeather, recommendDishType } from '../../services/weather.js'
import Interaction from '../../models/interaction.js'

export default async function chefRoutes(fastify, opts) {

    fastify.post('/analyze', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        try {
            console.log('=== ANALYZE REQUEST WEB ===')
            const { image, location } = request.body || {}

            if (!image || typeof image !== 'string' || image.length < 100) {
                return reply.code(400).send({ error: 'Invalid image format.' })
            }

            console.log(`🔍 Analyzing image for user: ${request.user.username}`)
            const imageAnalysis = await getIngredientsFromImage(image);
            if (!imageAnalysis || !imageAnalysis.ingredientes || imageAnalysis.ingredientes.length === 0) {
                return reply.code(400).send({ error: 'No se detectaron ingredientes.' })
            }

            let lat, lon;
            let weatherData = { temp: 20, description: 'clouds', fallback: true };
            let dishContext = 'moderado';
            let shopsData = { shops: [] };

            if (location) {
                try {
                    const parts = location.split(',');
                    if (parts.length === 2) {
                        lat = parseFloat(parts[0]);
                        lon = parseFloat(parts[1]);
                    } else {
                        const coord = await getCoordinates(location);
                        lat = coord.lat;
                        lon = coord.lon;
                    }

                    if (lat && lon) {
                        const [wResult, sResult] = await Promise.all([
                            getWeather(lat, lon),
                            findNearbyShops(lat, lon)
                        ]);
                        
                        if (wResult) {
                            weatherData = wResult;
                            dishContext = recommendDishType(wResult);
                        }
                        
                        if (sResult) shopsData = sResult;
                    }
                } catch(e) { console.log('Error procesando ubicación:', e.message); }
            }

            const [recipe, spoonacularBasic] = await Promise.all([
                generateRecipe(imageAnalysis.ingredientes, dishContext),
                getRecipesFromIngredients(imageAnalysis.ingredientes, 2) 
            ]);

            let spoonacularDetailed = [];
            if (spoonacularBasic && spoonacularBasic.length > 0) {
                spoonacularDetailed = await Promise.all(
                    spoonacularBasic.map(async (basicRecipe) => {
                        const details = await getRecipeDetails(basicRecipe.id);
                        return details ? { ...basicRecipe, ...details } : basicRecipe;
                    })
                );
            }

            if (request.user && request.user.userid) {
                try {
                    const newInteraction = new Interaction({
                        userId: request.user.userid,
                        action: 'analyze_fridge',
                        detectedIngredients: imageAnalysis.ingredientes,
                        generatedRecipe: recipe.nombre_receta,
                        weatherContext: dishContext
                    });
                    await newInteraction.save();
                    console.log('💾 Historial guardado en MongoDB para el usuario:', request.user.username);
                } catch (dbError) {
                    console.error('⚠️ Error guardando en MongoDB:', dbError.message);
                }
            }

            const result = {
                imageAnalysis,
                weather: weatherData,
                recipe: recipe, 
                spoonacularRecipes: spoonacularDetailed,
                shops: shopsData.shops || []
            };

            console.log('✅ Analysis successful for Web')
            return reply.send({ success: true, user: request.user.username, ...result })

        } catch (err) {
            console.error('Chef analyze error:', err.message)
            return reply.code(500).send({ error: 'Failed to analyze image' })
        }
    })

    fastify.post('/recipe', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        try {
            const { ingredients, context } = request.body || {}
            if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
                return reply.code(400).send({ error: 'Missing ingredients' })
            }
            const dishType = context || 'moderado'
            const recipe = await generateRecipe(ingredients, dishType)
            return reply.send({ success: true, user: request.user.username, recipe })
        } catch (err) { 
            return reply.code(500).send({ error: 'Failed to generate recipe' }) 
        }
    })
}