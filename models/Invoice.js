const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
  product_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1']
  },
  unit_price: {
    type: Number,
    required: true,
    min: [0, 'Unit price cannot be negative']
  }
});

const invoiceSchema = new mongoose.Schema({
  invoice_number: {
    type: String,
    required: [true, 'Invoice number is required'],
    trim: true,
    unique: true
  },
  date: {
    type: Date,
    default: Date.now
  },
  items_added: [invoiceItemSchema],
  total_amount: {
    type: Number,
    required: true,
    min: [0, 'Total amount cannot be negative']
  },
  supplier_name: {
    type: String,
    trim: true,
    maxlength: [100, 'Supplier name cannot exceed 100 characters']
  },
  processed_at: {
    type: Date,
    default: Date.now
  },
  ocr_confidence: {
    type: Number,
    min: [0, 'OCR confidence cannot be negative'],
    max: [100, 'OCR confidence cannot exceed 100']
  }
});

// Index for efficient querying
invoiceSchema.index({ invoice_number: 1 });
invoiceSchema.index({ date: -1 });

module.exports = mongoose.model('Invoice', invoiceSchema);