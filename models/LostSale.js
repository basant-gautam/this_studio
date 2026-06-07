const mongoose = require('mongoose');

const lostSaleSchema = new mongoose.Schema({
  product_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: [true, 'Product ID is required']
  },
  date: {
    type: Date,
    default: Date.now
  },
  quantity_missed: {
    type: Number,
    required: [true, 'Quantity missed is required'],
    min: [1, 'Quantity missed must be at least 1']
  },
  customer_feedback: {
    type: String,
    trim: true,
    maxlength: [200, 'Customer feedback cannot exceed 200 characters']
  },
  urgency_level: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  }
});

// Index for efficient querying by product and date
lostSaleSchema.index({ product_id: 1, date: -1 });

module.exports = mongoose.model('LostSale', lostSaleSchema);