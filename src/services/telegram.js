import TelegramBot from 'node-telegram-bot-api'
import config from 'config'
import { getIngredientsFromImage, generateRecipe } from '../models/ollama/index.js';
import { findNearbyShops } from './maps.js'; 
import { getRecipesFromIngredients, translateToSpanish } from './spoonacular.js';

let botInstance = null;
const userState = {};

export function initTelegramBot() {
    try {
        const token = config.get('telegram.botToken')
        if (!token || token === 'YOUR_TELEGRAM_BOT_TOKEN') {
            console.warn('Telegram bot disabled: Token not configured.')
            return null
        }

        botInstance = new TelegramBot(token, { polling: true })

        botInstance.on('message', async (msg) => {
            if (msg.photo) return;
            const chatId = msg.chat.id;

            if (msg.location) {
                userState[chatId] = { lat: msg.location.latitude, lon: msg.location.longitude };
                await botInstance.sendMessage(chatId, '✅ *Ubicación guardada.*\nAhora envíame una foto de tus ingredientes.', {parse_mode: 'Markdown'});
                return;
            }

            if (msg.text === '/start') {
                const opts = {
                    reply_markup: {
                        keyboard: [[{ text: '📍 Compartir mi Ubicación', request_location: true }]],
                        resize_keyboard: true,
                        one_time_keyboard: true
                    },
                    parse_mode: 'Markdown'
                };
                await botInstance.sendMessage(chatId, '👨‍🍳 *¡Bienvenido a ChefMind!*\n\nComparte tu ubicación para buscar supermercados, o envíame una foto directamente para empezar.', opts);
            }
        });

        botInstance.on('photo', async (msg) => {
            const chatId = msg.chat.id;
            const statusMsg = await botInstance.sendMessage(chatId, '📸 *Analizando foto con IA...*', {parse_mode: 'Markdown'});
            
            try {
                const photoId = msg.photo[msg.photo.length - 1].file_id;
                const file = await botInstance.getFile(photoId);
                const fileUrl = `https://api.telegram.org/file/bot${token}/${file.file_path}`;
                const imageResponse = await fetch(fileUrl);
                const base64Image = Buffer.from(await imageResponse.arrayBuffer()).toString('base64');
                const imageAnalysis = await getIngredientsFromImage(base64Image);
                if (!imageAnalysis?.ingredientes?.length) {
                    await botInstance.editMessageText('❌ No detecté ingredientes claros.', { chat_id: chatId, message_id: statusMsg.message_id });
                    return;
                }

                await botInstance.editMessageText(`✅ *Detectado:* ${imageAnalysis.ingredientes.join(', ')}\n🍳 *Procesando receta y supermercados...*`, { chat_id: chatId, message_id: statusMsg.message_id, parse_mode: 'Markdown' });

                let shopsText = '';
                if (userState[chatId]) {
                    const { lat, lon } = userState[chatId];
                    const mapsData = await findNearbyShops(lat, lon);
                    
                    if (!mapsData.fallback && mapsData.shops && mapsData.shops.length > 0) {
                        shopsText = `\n🛒 *Supermercados Cercanos:*\n` + mapsData.shops.slice(0, 3).map(s => `🏪 ${s.name}`).join('\n') + '\n';
                    }
                }

                const dishContext = 'moderado';
                const [recipe, spoonRecipes] = await Promise.all([
                    generateRecipe(imageAnalysis.ingredientes, dishContext),
                    getRecipesFromIngredients(imageAnalysis.ingredientes, 1)
                ]);

                let spoonText = "";
                if (spoonRecipes && spoonRecipes.length > 0) {
                    const sp = spoonRecipes[0];
                    const titleEs = await translateToSpanish(sp.title); 
                    spoonText = `\n🌐 *Opción Web (Spoonacular):*\n🍳 ${titleEs}\n🔗 [Ver Receta](https://spoonacular.com/recipes/${sp.title.replace(/\s+/g,'-')}-${sp.id})\n`;
                }

                let replyText = `👨‍🍳 *CHEFMIND HA CREADO:* ${recipe.nombre_receta}\n\n`;
                replyText += `⏱️ ${recipe.tiempo_minutos} min | 📊 ${recipe.dificultad}\n\n`;
                replyText += `*✅ Usarás:*\n${recipe.ingredientes_usados.map(i => `• ${i}`).join('\n')}\n\n`;

                if (recipe.ingredientes_faltantes?.length) {
                     replyText += `*❌ Te falta:*\n${recipe.ingredientes_faltantes.map(i => `• ${i}`).join('\n')}\n\n`;
                }

                replyText += `*📝 Pasos:*\n`;
                recipe.pasos.forEach((paso, idx) => { replyText += `${idx + 1}. ${paso}\n`; });

                replyText += shopsText + spoonText;

                await botInstance.sendMessage(chatId, replyText, {parse_mode: 'Markdown', disable_web_page_preview: true});
                await botInstance.deleteMessage(chatId, statusMsg.message_id);

            } catch (error) {
                console.error("Telegram Photo Error:", error);
                await botInstance.editMessageText('❌ *Hubo un error al procesar la imagen.*', { chat_id: chatId, message_id: statusMsg.message_id, parse_mode: 'Markdown' });
            }
        });

        console.log('✅ Telegram bot initialized')
        return botInstance
    } catch (err) {
        console.error('❌ Telegram bot init error:', err.message)
        return null
    }
}

export function getBot() { return botInstance }

export async function sendMessage(chatId, text, options = {}) {
    if (!botInstance) return
    try { await botInstance.sendMessage(chatId, text, options) } 
    catch (err) { console.error('Telegram send error:', err.message) }
}