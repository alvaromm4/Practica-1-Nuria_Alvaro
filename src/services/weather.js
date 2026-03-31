import axios from 'axios'
import config from 'config'

export async function getWeather(lat, lon) {
    try {
        console.log(`🌤️  [OPENWEATHER] Getting weather for: ${lat}, ${lon}`)
        const apiKey = config.get('weather.apiKey')
        const baseUrl = config.get('weather.baseUrl')

        if (!apiKey || apiKey === 'YOUR_OPENWEATHER_API_KEY') {
            console.warn('⚠️  [OPENWEATHER] API key not set - using fallback data')
            return {
                temp: 20,
                description: 'moderado',
                humidity: 60,
                fallback: true
            }
        }

        const url = `${baseUrl}/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric&lang=es`
        console.log(`📡 [OPENWEATHER] API call: ${url.replace(apiKey, '***API_KEY***')}`)

        const res = await axios.get(url, { timeout: 5000 })

        console.log(`📡 [OPENWEATHER] Response status: ${res.status}`)
        console.log(`🌡️  [OPENWEATHER] Raw data: ${JSON.stringify(res.data, null, 2)}`)

        const weatherData = {
            temp: res.data?.main?.temp || 20,
            description: res.data?.weather?.[0]?.description?.toLowerCase() || 'moderado',
            humidity: res.data?.main?.humidity || 60,
            fallback: false
        }

        console.log(`✅ [OPENWEATHER] Weather: ${weatherData.temp}°C, ${weatherData.description}, ${weatherData.humidity}% humidity`)
        return weatherData
    } catch (err) {
        console.error('❌ [OPENWEATHER] Weather API error:', err.message)
        return {
            temp: 20,
            description: 'moderado',
            humidity: 60,
            fallback: true
        }
    }
}

export function recommendDishType(weatherData) {
    const { temp, description } = weatherData
    
    if (temp > 25 || description.includes('claro') || description.includes('despejado') || description.includes('sol')) {
        return 'frío y refrescante'
    }
    
    if (temp < 15 || description.includes('lluv') || description.includes('nub') || description.includes('nieve')) {
        return 'caliente y reconfortante'
    }
    
    return 'moderado'
}