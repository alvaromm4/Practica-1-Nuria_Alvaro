import mongoose from 'mongoose'

const InteractionSchema = new mongoose.Schema({
    userId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: true 
    },
    action: { 
        type: String, 
        required: true 
    },
    detectedIngredients: [{ type: String }],
    generatedRecipe: { type: String },
    weatherContext: { type: String }
}, { timestamps: true })

const Interaction = mongoose.models.Interaction || mongoose.model('Interaction', InteractionSchema)

export default Interaction