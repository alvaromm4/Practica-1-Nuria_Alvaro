# Chef Creativo - Sistema de Análisis de Imágenes Culinarias

Un sistema completo para analizar imágenes de neveras/alacenas y generar recetas personalizadas basadas en ingredientes detectados, clima local y ubicación.

## 🚀 Características

- **🔍 Análisis de Imágenes**: Detecta ingredientes usando **Ollama Cloud** (LLaVA model)
- **🌤️ Integración Climática**: Adapta recetas según el clima local
- **🏪 Búsqueda de Supermercados**: Encuentra tiendas cercanas para ingredientes faltantes
- **🍳 Generación de Recetas**: Crea recetas personalizadas con instrucciones detalladas
- **🔐 Autenticación JWT**: Sistema seguro de usuarios
- **📱 Interfaz Web Moderna**: Experiencia de usuario intuitiva
- **🔗 APIs Externas**: Integración con múltiples servicios externos

## 🛠️ Tecnologías

- **Backend**: Node.js + Fastify
- **Base de Datos**: MongoDB con Mongoose
- **Autenticación**: JWT + bcrypt
- **APIs Externas**:
  - Together AI (Ollama Cloud - análisis de imágenes)
  - OpenWeather (clima)
  - Nominatim (geocodificación y supermercados)
  - Spoonacular (recetas adicionales)

## 🦙 Ollama Cloud Setup

Este proyecto usa **Ollama Cloud** a través de Together AI para análisis de imágenes, evitando la necesidad de instalar Ollama localmente.

### Servicios de Ollama Cloud Disponibles:

1. **Together AI** (Recomendado): https://together.ai
   - Modelos LLaVA disponibles
   - API compatible con OpenAI
   - Fácil configuración

2. **Replicate**: https://replicate.com
   - Modelos Ollama hospedados
   - Buena documentación

3. **Hugging Face**: https://huggingface.co/inference-endpoints
   - Endpoints de inferencia
   - Modelos open source

### Configuración Rápida con Together AI:

1. Regístrate en https://together.ai
2. Obtén tu API key
3. Actualiza `config/local.json`:
```json
{
  "ollama": {
    "host": "https://api.together.xyz",
    "key": "tu_api_key_aqui",
    "model": "llava-hf/llava-1.5-7b-hf"
  }
}
```

## ⚙️ Configuración

### 1. Clonar e instalar dependencias

```bash
git clone <repository-url>
cd chef-creativo
npm install
```

### 2. Configurar APIs

Edita `config/local.json` con tus API keys reales:

```json
{
  "ollama": {
    "host": "https://api.together.xyz",
    "key": "tu_api_key_de_together_ai",
    "model": "llava-hf/llava-1.5-7b-hf"
  },
  "weather": {
    "apiKey": "your-openweather-api-key"
  },
  "spoonacular": {
    "apiKey": "your-spoonacular-api-key"
  }
}
```

### 3. Obtener API Keys

- **Together AI (Ollama Cloud)**: https://together.ai - Regístrate y obtén tu API key para usar modelos LLaVA
- **OpenWeather**: https://openweathermap.org/api
- **Spoonacular**: https://spoonacular.com/food-api

### 4. Iniciar el servidor

```bash
npm start
```

El servidor estará disponible en `http://localhost:3000`

## 🧪 Probar el Sistema

### Verificar APIs:

1. **Análisis de Imágenes**: Sube una foto de nevera en la web
2. **Clima**: Se obtiene automáticamente con geolocalización
3. **Supermercados**: Se buscan automáticamente cerca de tu ubicación
4. **Recetas Adicionales**: Spoonacular proporciona opciones extra

### Logging Detallado:

El sistema muestra logs detallados en la consola del servidor:
```
🔗 Calling Ollama API at https://api.together.xyz/v1/chat/completions
📡 [OLLAMA] API Response status: 200
📊 API Response - Ingredients found: 5
✅ [OLLAMA] Successfully parsed JSON response
```

### Solución de Problemas:

- **"FALLBACK" en logs**: Verifica que las API keys sean válidas
- **Error 401**: API key incorrecta o expirada
- **Error 429**: Límite de requests alcanzado
- **Sin resultados**: Verifica conexión a internet

## 🔧 APIs Utilizadas

### Análisis de Imágenes (OpenAI)
- Detecta ingredientes visibles en imágenes
- Retorna lista estructurada de alimentos encontrados

### Clima (OpenWeather)
- Obtiene temperatura y condiciones climáticas
- Adapta recomendaciones de recetas (frío/caliente)

### Geocodificación (Nominatim)
- Convierte coordenadas en direcciones
- Busca supermercados cercanos

### Recetas (Spoonacular)
- Proporciona recetas adicionales basadas en ingredientes
- Información detallada de nutrición y popularidad

## 📊 Logging Detallado

El sistema incluye logging comprehensivo que muestra:
- ✅ Llamadas exitosas a APIs
- ❌ Errores y fallbacks utilizados
- 📊 Datos procesados y tiempos de respuesta
- 🔄 Estado de cada servicio externo

## 🐛 Solución de Problemas

### API Keys no configuradas
Si ves "FALLBACK" en los logs, verifica que tus API keys estén correctamente configuradas.

### Error 404 en análisis de imagen
Asegúrate de que tu API key de OpenAI sea válida y tengas créditos disponibles.

### Sin resultados de Spoonacular
Verifica que tu API key de Spoonacular esté configurada correctamente.

## 📝 Notas de Desarrollo

- El sistema usa datos de fallback cuando las APIs no están disponibles
- Todas las llamadas a APIs externas incluyen timeout y manejo de errores
- La interfaz web es completamente responsive
- El sistema soporta múltiples usuarios con autenticación JWT

## 🤝 Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request