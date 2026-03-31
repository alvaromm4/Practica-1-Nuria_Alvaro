import axios from 'axios'
import config from 'config'

/**
 * Definimos los parámetros 
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number} 
 */

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; 
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

/**
 * 
 * @param {string} address 
 * @returns {Promise<object>} 
 */
export async function getCoordinates(address) {
    try {
        console.log(`🗺️  [NOMINATIM] Geocoding address: "${address}"`)
        const baseUrl = config.get('maps.nominatimUrl')
        const url = `${baseUrl}/search?q=${encodeURIComponent(address)}&format=json&limit=1`

        console.log(`📡 [NOMINATIM] API call: ${url}`)
        const res = await axios.get(url, {
            timeout: 5000,
            headers: { 'User-Agent': 'ChefCreativo/1.0' }
        })

        console.log(`📡 [NOMINATIM] Response status: ${res.status}`)
        console.log(`📊 [NOMINATIM] Results found: ${res.data?.length || 0}`)

        if (!res.data || res.data.length === 0) {
            throw new Error('Address not found')
        }

        const item = res.data[0]
        const result = {
            lat: parseFloat(item.lat),
            lon: parseFloat(item.lon),
            name: item.display_name,
            fallback: false
        }

        console.log(`✅ [NOMINATIM] Coordinates: ${result.lat}, ${result.lon}`)
        console.log(`🏙️  [NOMINATIM] Location: ${result.name}`)
        return result
    } catch (err) {
        console.error('❌ [NOMINATIM] Geocoding error:', err.message)
        return { lat: 0, lon: 0, name: 'Unknown', fallback: true }
    }
}

/**
 * 
 * @param {number} lat 
 * @param {number} lon 
 * @returns {Promise<array>} 
 */
export async function findNearbyShops(lat, lon) {
    try {
        console.log(`🏪 [NOMINATIM] Finding shops near: ${lat}, ${lon}`)
        const baseUrl = config.get('maps.nominatimUrl')

        const url = `${baseUrl}/reverse?lat=${lat}&lon=${lon}&zoom=15&format=json&addressdetails=1`
        console.log(`📡 [NOMINATIM] Reverse geocoding: ${url}`)

        const res = await axios.get(url, {
            timeout: 5000,
            headers: { 'User-Agent': 'ChefCreativo/1.0' }
        })

        console.log(`📡 [NOMINATIM] Reverse geocoding status: ${res.status}`)

        let shops = [];
        const searchRadii = [1, 5, 10, 20, 50, 100]; 
        
        for (const radiusKm of searchRadii) {
            if (shops.length >= 5) break; 
            
            const latOffset = radiusKm / 111.32;
            const lonOffset = radiusKm / (111.32 * Math.cos(lat * Math.PI / 180));
            
            const minLat = lat - latOffset;
            const maxLat = lat + latOffset;
            const minLon = lon - lonOffset;
            const maxLon = lon + lonOffset;
            
            const shopTypes = ['amenity=supermarket', 'shop=supermarket', 'shop=convenience', 'shop=grocery'];
            
            for (const shopType of shopTypes) {
                if (shops.length >= 5) break;
                
                const shopSearchUrl = `${baseUrl}/search?${shopType}&bounded=1&viewbox=${minLon},${minLat},${maxLon},${maxLat}&format=json&limit=${6 - shops.length}`
                console.log(`📡 [NOMINATIM] Shop search (${shopType}, ${radiusKm}km): ${shopSearchUrl}`)
                
                try {
                    const shopRes = await axios.get(shopSearchUrl, {
                        timeout: 5000,
                        headers: { 'User-Agent': 'ChefCreativo/1.0' }
                    });
                    
                    if (shopRes.data && shopRes.data.length > 0) {
                        const newShops = shopRes.data.map(shop => ({
                            name: shop.name || shop.tags?.name || 'Tienda',
                            address: shop.display_name,
                            lat: parseFloat(shop.lat),
                            lon: parseFloat(shop.lon),
                            distance: calculateDistance(lat, lon, parseFloat(shop.lat), parseFloat(shop.lon))
                        })).filter(shop => shop.distance <= radiusKm); 
                        
                        shops = [...shops, ...newShops];
                        console.log(`🏪 [NOMINATIM] Found ${newShops.length} shops with ${shopType} (${radiusKm}km radius)`)
                    }
                } catch (err) {
                    console.log(`⚠️ [NOMINATIM] Failed to search ${shopType}: ${err.message}`)
                }
            }
        }
        
        shops.sort((a, b) => a.distance - b.distance);
        shops = shops.slice(0, 5);
        
        console.log(`✅ [NOMINATIM] Final result: ${shops.length} shops found`)
        if (shops.length > 0) {
            console.log(`🏪 [NOMINATIM] Closest shop: ${shops[0].name} (${shops[0].distance.toFixed(1)}km away)`)
        }
        if (shops.length > 0) {
            console.log(`🏪 [NOMINATIM] First shop: ${shops[0].name} at ${shops[0].address}`)
        }

        return {
            shops,
            fallback: false
        }
    } catch (err) {
        console.error('❌ [NOMINATIM] Shops search error:', err.message)
        return {
            shops: [{ name: 'Supermercado local', address: 'Busca en maps.google.com', lat: lat, lon: lon }],
            fallback: true
        }
    }
}
