import axios from 'axios'
import config from 'config'

const aisleTranslations = {
    'Produce': 'Verduras y Frutas', 'Meat': 'Carnes', 'Seafood': 'Pescados y Mariscos',
    'Dairy': 'Lácteos', 'Bakery/Bread': 'Panadería', 'Pasta and Rice': 'Pasta y Arroz',
    'Spices and Seasonings': 'Especias y Condimentos', 'Oil, Vinegar, Salad Dressing': 'Aceites y Vinagres',
    'Canned and Jarred': 'Enlatados', 'Beverages': 'Bebidas', 'Frozen': 'Congelados',
    'Sweet Snacks': 'Dulces y Snacks', 'Cereal': 'Cereales', 'Nuts': 'Frutos Secos',
    'Alcoholic Beverages': 'Bebidas Alcohólicas', 'Baking': 'Repostería', 'Gluten Free': 'Sin Gluten',
    'Health Foods': 'Alimentos Saludables', 'Ethnic Foods': 'Comidas Étnicas', 'Tea and Coffee': 'Té y Café',
    'Milk, Eggs, Other Dairy': 'Lácteos', 'Refrigerated': 'Refrigerados', 'Savory Snacks': 'Snacks Salados',
    'Condiments': 'Condimentos', 'Online': 'En Línea', 'Bulk': 'A Granel', 'Cheese': 'Quesos',
    'Dried Fruits': 'Frutas Secas', 'Poultry': 'Aves', 'Breakfast': 'Desayuno',
    'Gourmet': 'Gourmet', 'Not in Grocery Store/Homemade': 'Casero', '': 'Otros'
}

export async function translateText(text, fromLang = 'en', toLang = 'es') {
    try {
        if (!text || text.trim() === '') return text;
        const res = await axios.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${fromLang}&tl=${toLang}&dt=t&q=${encodeURIComponent(text)}`);
        return res.data[0].map(item => item[0]).join('');
    } catch (e) {
        console.error(`⚠️ Error traduciendo "${text}":`, e.message);
        return text; 
    }
}

export async function getRecipesFromIngredients(ingredients, number = 5) {
    try {
        const apiKey = config.get('spoonacular.apiKey')
        const baseUrl = config.get('spoonacular.baseUrl')

        if (!apiKey || apiKey === 'YOUR_SPOONACULAR_API_KEY') return null

        console.log(`🍳 [SPOONACULAR] Ingredientes originales (ES):`, ingredients);

        const translatedArray = await Promise.all(
            ingredients.map(async (ing) => {
                const translated = await translateText(ing, 'es', 'en');
                return translated.trim().toLowerCase();
            })
        );

        console.log(`🌍 [SPOONACULAR] Ingredientes traducidos (EN):`, translatedArray);

        const ingredientsStringEn = translatedArray.join(',');

        const url = `${baseUrl}/recipes/findByIngredients?ingredients=${encodeURIComponent(ingredientsStringEn)}&number=${number}&ranking=2&ignorePantry=true&apiKey=${apiKey}`
        
        console.log(`📡 [SPOONACULAR] API call URL construida (ocultando key): ${url.replace(apiKey, '***')}`);
        
        const res = await axios.get(url, { timeout: 10000 })
        
        return res.data
    } catch (err) {
        console.error('❌ [SPOONACULAR] Recipe search error:', err.message)
        return null
    }
}

export async function getRecipeDetails(recipeId) {
    try {
        const apiKey = config.get('spoonacular.apiKey')
        const baseUrl = config.get('spoonacular.baseUrl')
        if (!apiKey || apiKey === 'YOUR_SPOONACULAR_API_KEY') return null
        const url = `${baseUrl}/recipes/${recipeId}/information?apiKey=${apiKey}`
        const res = await axios.get(url, { timeout: 10000 })
        return res.data
    } catch (err) { return null }
}

export async function translateToSpanish(text) {
    return await translateText(text, 'en', 'es');
}

export async function getRecipeDetailsTranslated(recipeId) {
    try {
        const recipe = await getRecipeDetails(recipeId);
        if (!recipe) return null;

        if (recipe.title) recipe.title = await translateToSpanish(recipe.title);
        if (recipe.summary) recipe.summary = await translateToSpanish(recipe.summary);
        if (recipe.instructions) recipe.instructions = await translateToSpanish(recipe.instructions);

        if (recipe.analyzedInstructions?.length > 0) {
            for (const inst of recipe.analyzedInstructions) {
                if (inst.steps?.length > 0) {
                    for (const step of inst.steps) {
                        if (step.step) step.step = await translateToSpanish(step.step);
                    }
                }
            }
        }

        if (recipe.extendedIngredients?.length > 0) {
            const categorizedIngredients = {}
            for (const ingredient of recipe.extendedIngredients) {
                if (ingredient.name) ingredient.name = await translateToSpanish(ingredient.name);
                if (ingredient.original) ingredient.original = await translateToSpanish(ingredient.original);
                
                const aisle = ingredient.aisle || ''
                const category = aisleTranslations[aisle] || 'Otros'
                if (!categorizedIngredients[category]) categorizedIngredients[category] = []
                
                categorizedIngredients[category].push({
                    name: ingredient.name, amount: ingredient.amount,
                    unit: ingredient.unit, original: ingredient.original
                })
            }
            recipe.categorizedIngredients = categorizedIngredients
        }
        return recipe;
    } catch (err) { return null }
}