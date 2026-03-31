import mongoose from 'mongoose'
import config from 'config'

export async function connectDB() {
    const url = config.get('db.url')
    try {
        await mongoose.connect(url, {
        })
        console.log('MongoDB connected')
    } catch (err) {
        console.error('MongoDB connection error:', err)
        throw err
    }
}

export default connectDB
