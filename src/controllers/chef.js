import { getIngredientsFromImage, generateRecipe } from '../models/ollama/index.js'
import { getWeather, recommendDishType } from '../services/weather.js'
import { getCoordinates, findNearbyShops } from '../services/maps.js'
import { getRecipesFromIngredients, getRecipeDetails, getRecipeDetailsTranslated } from '../services/spoonacular.js'
import config from 'config'

/**
 * Full Chef Creativo workflow:
 * 1. Extract ingredients from image
 * 2. Get weather for location
 * 3. Generate contextualized recipe
 * 4. Find nearby shops for missing ingredients
 * @param {string} imageBase64 - base64 image
 * @param {string|null} userLocation - user's location (address or "lat,lon")
 * @returns {Promise<object>} - complete recipe workflow
 */
export async function processChefRequest(imageBase64, userLocation = null) {
    try {
        console.log('🍳 Chef Creativo: Starting request processing...')
        console.log(`📍 Location provided: ${userLocation ? 'YES' : 'NO'}`)

        console.log('📸 Step 1: Analyzing image with Ollama API...')
        console.log(`🔗 Calling Ollama API at ${config.get('ollama').host}/api/chat`)
        const ingredientsData = await getIngredientsFromImage(imageBase64)
        let ingredients = ingredientsData.ingredientes || []

        console.log(`📊 API Response - Ingredients found: ${ingredients.length}`)
        console.log(`📋 Ingredients: ${ingredients.join(', ')}`)
        console.log(`🔄 Using fallback data: ${ingredientsData.fallback ? 'YES' : 'NO'}`)

        if (!ingredients.length) {
            console.warn('⚠️  No ingredients detected - applying smart defaults and continuing')

            ingredientsData.fallback = true
            ingredients = ['verduras mixtas', 'proteína', 'carbohidratos']
            ingredientsData.ingredientes = ingredients
            ingredientsData.descripcion = 'No se detectaron ingredientes; usando sugeridos'
            ingredientsData.warning = 'No se detectaron ingredientes en la imagen. Revisa la foto o intenta de nuevo.'
        }

        let dishType = 'moderado'
        let weatherInfo = null
        let coords = null

        if (userLocation) {
            console.log('🌤️  Step 2: Getting weather data...')
            coords = { lat: 0, lon: 0 }

            if (userLocation.includes(',')) {
                const [lat, lon] = userLocation.split(',').map(parseFloat)
                coords = { lat, lon }
                console.log(`📍 Parsed coordinates: ${lat}, ${lon}`)
            } else {
                console.log(`🏙️  Geocoding address: ${userLocation}`)
                console.log(`🔗 Calling Nominatim API for geocoding`)
                const coordsResult = await getCoordinates(userLocation)
                coords = coordsResult
                console.log(`📍 Geocoded result: ${coords.lat}, ${coords.lon} (${coords.name})`)
                console.log(`🔄 Using fallback geocoding: ${coords.fallback ? 'YES' : 'NO'}`)
            }

            if (!coords.fallback) {
                console.log(`🌡️  Calling OpenWeather API for coordinates: ${coords.lat}, ${coords.lon}`)
                const weather = await getWeather(coords.lat, coords.lon)
                weatherInfo = weather
                dishType = recommendDishType(weather)
                console.log(`🌤️  Weather data: ${weather.temp}°C, ${weather.description}, ${weather.humidity}% humidity`)
                console.log(`🍽️  Recommended dish type: ${dishType}`)
                console.log(`🔄 Using fallback weather: ${weather.fallback ? 'YES' : 'NO'}`)
            } else {
                console.log('⚠️  Skipping weather API call due to geocoding fallback')
            }
        } else {
            console.log('⚠️  No location provided - skipping weather and shops')
        }

        console.log('📖 Step 3: Generating recipe...')
        console.log(`🔗 Calling Ollama API for recipe generation with ${ingredients.length} ingredients`)
        console.log(`🍳 Dish context: ${dishType}`)
        let recipe = await generateRecipe(ingredients, dishType)
        console.log(`📋 Recipe generated: "${recipe.nombre_receta || 'Unknown'}"`)
        console.log(`⏱️  Cooking time: ${recipe.tiempo_minutos || 'N/A'} minutes`)
        console.log(`👥 Servings: ${recipe.porciones || 'N/A'}`)
        console.log(`🔄 Using fallback recipe: ${recipe.fallback ? 'YES' : 'NO'}`)

        const recipeIngredients = recipe.ingredientes || [];
        const usedIngredients = ingredients; 
        const missedIngredients = recipeIngredients.filter(recipeIng => 
            !ingredients.some(ing => 
                recipeIng.toLowerCase().includes(ing.toLowerCase()) || 
                ing.toLowerCase().includes(recipeIng.toLowerCase())
            )
        );
        recipe.usedIngredients = usedIngredients;
        recipe.missedIngredients = missedIngredients;
        recipe.usedIngredientCount = usedIngredients.length;
        recipe.missedIngredientCount = missedIngredients.length;

        let spoonacularRecipes = null
        console.log('🍳 Step 3.5: Checking Spoonacular recipes API...')
        const spoonacularData = await getRecipesFromIngredients(ingredients, 2)
        if (spoonacularData && spoonacularData.length > 0) {
            console.log(`📖 Getting detailed information for ${spoonacularData.length} Spoonacular recipes...`)
            spoonacularRecipes = []

            for (const basicRecipe of spoonacularData) {
                const detailedRecipe = await getRecipeDetailsTranslated(basicRecipe.id)
                if (detailedRecipe) {
                    spoonacularRecipes.push({
                        id: detailedRecipe.id,
                        title: detailedRecipe.title,
                        image: detailedRecipe.image,
                        readyInMinutes: detailedRecipe.readyInMinutes,
                        servings: detailedRecipe.servings,
                        summary: detailedRecipe.summary,
                        instructions: detailedRecipe.instructions,
                        analyzedInstructions: detailedRecipe.analyzedInstructions,
                        extendedIngredients: detailedRecipe.extendedIngredients,
                        categorizedIngredients: detailedRecipe.categorizedIngredients,
                        sourceUrl: detailedRecipe.sourceUrl,
                        spoonacularSourceUrl: detailedRecipe.spoonacularSourceUrl,
                        usedIngredientCount: basicRecipe.usedIngredientCount || 0,
                        missedIngredientCount: basicRecipe.missedIngredientCount || 0,
                        usedIngredients: basicRecipe.usedIngredients || [],
                        missedIngredients: basicRecipe.missedIngredients || []
                    })
                    console.log(`✅ Detailed recipe: "${detailedRecipe.title}" (${detailedRecipe.readyInMinutes}min)`)
                } else {
                    spoonacularRecipes.push(basicRecipe)
                    console.log(`⚠️  Using basic recipe: "${basicRecipe.title}"`)
                }
            }

            console.log(`✅ Found ${spoonacularRecipes.length} detailed recipes from Spoonacular`)
        } else {
            console.log('⚠️  No Spoonacular recipes available (API key not set or no results)')
        }

        let shops = null
        if (userLocation && weatherInfo && coords) {
            console.log('🏪 Step 4: Finding nearby supermarkets...')
            console.log(`🔗 Calling Nominatim API for shops near ${coords.lat}, ${coords.lon}`)
            const shopsResult = await findNearbyShops(coords.lat, coords.lon)
            shops = shopsResult.shops
            console.log(`🏪 Found ${shops.length} nearby shops`)
            if (shops.length > 0) {
                console.log(`📍 Nearest shop: ${shops[0].name}`)
            }
            console.log(`🔄 Using fallback shops: ${shopsResult.fallback ? 'YES' : 'NO'}`)
        } else {
            console.log('⚠️  Skipping shop search (missing location, weather, or coordinates)')
        }

        console.log(`✅ Chef Creativo: Request completed successfully!`)
        console.log(`📊 SUMMARY:`)
        console.log(`   🔍 Image Analysis: ${ingredientsData.fallback ? 'FALLBACK' : 'API CALL'} (${ingredients.length} ingredients)`)
        console.log(`   🌤️  Weather: ${weatherInfo ? (weatherInfo.fallback ? 'FALLBACK' : 'API CALL') : 'SKIPPED'}`)
        console.log(`   📖 Recipe (Ollama): ${recipe.fallback ? 'FALLBACK' : 'API CALL'} (${recipe.nombre_receta})`)
        console.log(`   🍳 Recipes (Spoonacular): ${spoonacularRecipes ? spoonacularRecipes.length + ' recipes' : 'NOT AVAILABLE'}`)
        console.log(`   🏪 Shops: ${shops ? (shops.length > 0 ? (shops[0].fallback ? 'FALLBACK' : 'API CALL') : 'NONE') : 'SKIPPED'} (${shops?.length || 0} found)`)

        return {
            success: true,
            imageAnalysis: ingredientsData,
            recipe,
            spoonacularRecipes: spoonacularRecipes || [],
            weather: weatherInfo,
            shops: shops || [],
            createdAt: new Date()
        }
    } catch (err) {
        console.error('Chef request error:', err.message)
        return {
            error: 'Failed to process request',
            details: err.message,
            suggestion: 'Please try again later'
        }
    }
}

export async function generateSimpleRecipe(ingredients, userLocation = null) {
    try {
        console.log('🍳 Chef Creativo: Simple recipe mode')

        let dishType = 'moderado'
        let weatherInfo = null

        if (userLocation) {
            let coords = { lat: 0, lon: 0 }
            if (userLocation.includes(',')) {
                const [lat, lon] = userLocation.split(',').map(parseFloat)
                coords = { lat, lon }
            } else {
                const coordsResult = await getCoordinates(userLocation)
                coords = coordsResult
            }

            if (!coords.fallback) {
                const weather = await getWeather(coords.lat, coords.lon)
                weatherInfo = weather
                dishType = recommendDishType(weather)
            }
        }

        const recipe = await generateRecipe(ingredients, dishType)
        return {
            success: true,
            recipe,
            weather: weatherInfo
        }
    } catch (err) {
        console.error('Simple recipe error:', err.message)
        return {
            error: 'Failed to generate recipe',
            suggestion: 'Check your ingredients and try again'
        }
    }
}
