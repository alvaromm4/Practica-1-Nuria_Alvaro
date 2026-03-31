import config from 'config'

const SYSTEM_MESSAGE_TRIVIAL = `Actúa como un experto generador de preguntas para un juego de Trivial de cultura general. Tu objetivo es crear preguntas desafiantes, divertidas y veraces.

Instrucciones:
Crea una sola pregunta por cada petición.
Categorías permitidas: Historia, Deportes, Ciencia, Geografía, Arte o Cine.
Incluye 4 opciones de respuesta (una correcta y tres distractores creíbles).
La respuesta debe ser breve.

Formato de salida obligatorio (JSON):
{
  "categoria": "nombre_categoria",
  "pregunta": "texto_de_la_pregunta",
  "opciones": ["A", "B", "C", "D"],
  "respuesta_correcta": "texto_exacto_de_la_opcion_correcta",
  "explicacion_breve": "Un dato curioso de 15 palabras sobre la respuesta."
}
Evita preguntas demasiado obvias o ambiguas.`

const SYSTEM_MESSAGE_CHEF = `Eres un experto chef creativo y nutricionista de estrella Michelin. Tu rol es analizar una lista de ingredientes y crear recetas deliciosas, lógicas y con mucho sentido culinario.

REGLA DE ORO: NO ESTÁS OBLIGADO A USAR TODOS LOS INGREDIENTES. Es vital que NUNCA mezcles ingredientes que no combinen bien. Selecciona únicamente el subconjunto de ingredientes de la lista que armonicen de forma espectacular para crear un plato coherente. Ignora los ingredientes sobrantes.

Si consideras que faltan ingredientes básicos esenciales para que el plato funcione (ej. sal, aceite, ajo, agua, especias), añádelos en la sección "ingredientes_faltantes".

Formato OBLIGATORIO de salida (JSON):
{
  "nombre_receta": "Nombre atractivo",
  "tiempo_minutos": número,
  "dificultad": "facil|media|dificil",
  "porciones": número,
  "ingredientes_usados": [array de strings solo con lo que usaste de la lista],
  "ingredientes_faltantes": [array de strings con cosas que recomiendas añadir],
  "pasos": [array de strings con instrucciones],
  "tips": "Consejo culinario de 1-2 frases",
  "calorias_aproximadas": número
}

Adapta estrictamente la receta al contexto (si es frío y refrescante, haz platos frescos o ensaladas; si es caliente, guisos, cremas o salteados).`

export async function llmCall(msg) {
    try {
        const res = await fetch(config.get('ollama').host + '/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.get('ollama').key}`
            },
            body: JSON.stringify({
                model: config.get('ollama').model,
                messages: [{ role: "user", content: msg }],
                stream: false
            })
        })

        if (res.status !== 200) throw new Error(`LLM error: ${res.status}`)

        const body = await res.json()
        return body?.message?.content ?? 'Error consultando al oráculo'
    } catch (err) {
        console.error('❌ [OLLAMA] llmCall error:', err)
        return 'Error procesando la solicitud con la IA.'
    }
}

export async function getIngredientsFromImage(imageBase64) {
    try {
        console.log('🔍 [OLLAMA] Starting image analysis...')
        const prompt = `Analiza esta imagen de una nevera/alacena y extrae TODOS los ingredientes visibles exactamente como aparecen.
Sé específico y preciso: si ves tomates, di "tomates"; si ves huevos, di "huevos". 
No uses términos genéricos.
Responde SOLO con un JSON válido (sin explicaciones):
{
  "ingredientes": ["ingrediente 1", "ingrediente 2", ...],
  "descripcion": "Breve descripción del contenido"
}`
        const res = await fetch(config.get('ollama').host + '/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.get('ollama').key}`
            },
            body: JSON.stringify({
                model: config.get('ollama').model,
                messages: [
                    { role: "user", content: prompt, images: [imageBase64] }
                ],
                stream: false
            })
        })

        if (res.status !== 200) throw new Error(`LLM error: ${res.status}`)

        const body = await res.json()
        const content = body?.message?.content ?? ''

        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/)
            if (jsonMatch) return JSON.parse(jsonMatch[0])
            throw new Error('No JSON found in response')
        } catch (parseErr) {
            return { ingredientes: ['verduras mixtas', 'proteína', 'condimentos'], descripcion: 'Fallback', fallback: true }
        }
    } catch (err) {
        return { ingredientes: ['verduras mixtas', 'proteína', 'carbohidratos'], descripcion: 'Fallback', fallback: true }
    }
}

export async function generateRecipe(ingredients, dishContext = 'moderado') {
    try {
        console.log('👨‍🍳 [OLLAMA] Starting recipe generation...')
        const ingredientsList = ingredients.join(', ')
        
        const prompt = `${SYSTEM_MESSAGE_CHEF}

Contexto solicitado: ${dishContext}
Ingredientes disponibles en la cocina: ${ingredientsList}

Recuerda: Elige SOLO los ingredientes que combinen bien juntos y descarta el resto. 
DEVUELVE SOLO JSON VÁLIDO:`

        const res = await fetch(config.get('ollama').host + '/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.get('ollama').key}`
            },
            body: JSON.stringify({
                model: config.get('ollama').model,
                messages: [{ role: "user", content: prompt }],
                stream: false
            })
        })

        if (res.status !== 200) throw new Error(`LLM error: ${res.status}`)

        const body = await res.json()
        const content = body?.message?.content ?? ''

        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/)
            if (jsonMatch) return JSON.parse(jsonMatch[0])
            throw new Error('No JSON found in response')
        } catch {
            return generateSmartFallback(ingredients, dishContext)
        }
    } catch (err) {
        return generateSmartFallback(ingredients, dishContext)
    }
}

function generateSmartFallback(ingredients, dishContext = 'moderado') {
    const recipeTemplates = {
        'salad': {
            nombre_receta: 'Ensalada Fresca',
            tiempo_minutos: 15,
            dificultad: 'facil',
            calorias_aproximadas: 150,
            pasos: [
                `Lava y corta los ingredientes: ${ingredients.slice(0, 3).join(', ')}`,
                'Mezcla en un recipiente y sazona con aceite y sal'
            ],
            tips: 'Sirve inmediatamente'
        },
        'soup': {
            nombre_receta: 'Sopa Reconfortante',
            tiempo_minutos: 30,
            dificultad: 'media',
            calorias_aproximadas: 200,
            pasos: [
                `Hierve agua y agrega: ${ingredients.slice(0, 4).join(', ')}`,
                'Cocina por 20 minutos'
            ],
            tips: 'Perfecta para días fríos'
        },
        'stir-fry': {
            nombre_receta: 'Salteado Rápido',
            tiempo_minutos: 20,
            dificultad: 'facil',
            calorias_aproximadas: 250,
            pasos: [
                `Saltea a fuego alto: ${ingredients.slice(0, 4).join(', ')}`,
                'Mantén en movimiento constante'
            ],
            tips: 'Fuego alto es el secreto'
        }
    }

    let template = 'stir-fry'
    if (dishContext.includes('frío') || dishContext.includes('calor')) template = 'salad'
    else if (dishContext.includes('caliente') || dishContext.includes('frío')) template = 'soup'

    const recipe = { ...recipeTemplates[template] }
    recipe.porciones = 2
    recipe.ingredientes_usados = ingredients.slice(0, 4)
    recipe.ingredientes_faltantes = ['aceite de oliva', 'sal']
    return recipe
}