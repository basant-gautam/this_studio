const Product = require('../models/Product');
const LostSale = require('../models/LostSale');
const Invoice = require('../models/Invoice');
const { processInvoiceOCR } = require('../utils/ocrHelper');
const { generateWhatsAppURL } = require('../utils/whatsappHelper');

// Default stationery items for shop initialization
const defaultProducts = [
  { name: 'Classmate Notebook (Single Line)', current_stock: 50, reorder_threshold: 10, distributor_phone: '+919876543210', price: 25.00, category: 'notebook' },
  { name: 'Classmate Notebook (Four Line)', current_stock: 30, reorder_threshold: 8, distributor_phone: '+919876543210', price: 30.00, category: 'notebook' },
  { name: 'Reynolds Pen (Blue)', current_stock: 100, reorder_threshold: 20, distributor_phone: '+919876543211', price: 15.00, category: 'pen' },
  { name: 'Reynolds Pen (Black)', current_stock: 80, reorder_threshold: 15, distributor_phone: '+919876543211', price: 15.00, category: 'pen' },
  { name: 'A4 Paper Bundle (500 sheets)', current_stock: 25, reorder_threshold: 5, distributor_phone: '+919876543212', price: 250.00, category: 'paper' },
  { name: 'Fevicol Glue Stick', current_stock: 40, reorder_threshold: 8, distributor_phone: '+919876543213', price: 35.00, category: 'accessories' },
  { name: 'Camlin Pencil Set', current_stock: 60, reorder_threshold: 12, distributor_phone: '+919876543214', price: 45.00, category: 'accessories' },
  { name: 'Eraser (Nataraj)', current_stock: 200, reorder_threshold: 50, distributor_phone: '+919876543215', price: 5.00, category: 'accessories' },
  { name: 'Scale/Ruler (30cm)', current_stock: 35, reorder_threshold: 10, distributor_phone: '+919876543216', price: 20.00, category: 'accessories' },
  { name: 'Sharpener (Metal)', current_stock: 75, reorder_threshold: 15, distributor_phone: '+919876543217', price: 10.00, category: 'accessories' },
  { name: 'Sketch Pen Set (12 colors)', current_stock: 20, reorder_threshold: 5, distributor_phone: '+919876543218', price: 120.00, category: 'accessories' },
  { name: 'Drawing Book (A4)', current_stock: 40, reorder_threshold: 8, distributor_phone: '+919876543219', price: 80.00, category: 'notebook' },
  { name: 'Graph Paper Book', current_stock: 25, reorder_threshold: 5, distributor_phone: '+919876543220', price: 60.00, category: 'notebook' },
  { name: 'Stapler (Small)', current_stock: 15, reorder_threshold: 3, distributor_phone: '+919876543221', price: 150.00, category: 'accessories' },
  { name: 'Stapler Pins', current_stock: 50, reorder_threshold: 10, distributor_phone: '+919876543221', price: 25.00, category: 'accessories' },
  { name: 'Correction Fluid', current_stock: 30, reorder_threshold: 8, distributor_phone: '+919876543222', price: 40.00, category: 'accessories' },
  { name: 'Highlighter (Yellow)', current_stock: 45, reorder_threshold: 10, distributor_phone: '+919876543223', price: 25.00, category: 'pen' },
  { name: 'File Folder (Plastic)', current_stock: 60, reorder_threshold: 15, distributor_phone: '+919876543224', price: 35.00, category: 'accessories' },
  { name: 'Calculator (Basic)', current_stock: 12, reorder_threshold: 3, distributor_phone: '+919876543225', price: 200.00, category: 'accessories' },
  { name: 'Geometry Box', current_stock: 18, reorder_threshold: 4, distributor_phone: '+919876543226', price: 180.00, category: 'accessories' }
];

// Initialize shop with default products
const initializeShop = async (req, res) => {
  try {
    // Check if products already exist
    const existingProducts = await Product.countDocuments();
    
    if (existingProducts > 0) {
      return res.status(400).json({
        success: false,
        message: 'Shop already initialized. Use reset endpoint if you want to reinitialize.',
        existing_products_count: existingProducts
      });
    }

    // Insert default products
    const products = await Product.insertMany(defaultProducts);

    res.status(201).json({
      success: true,
      message: 'Shop initialized successfully with default stationery items',
      products_added: products.length,
      data: products
    });

  } catch (error) {
    console.error('Shop initialization error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to initialize shop',
      error: error.message
    });
  }
};

// Log lost sale
const logLostSale = async (req, res) => {
  try {
    const { product_id, quantity_missed, customer_feedback, urgency_level } = req.body;

    // Validate product exists
    const product = await Product.findById(product_id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Create lost sale record
    const lostSale = new LostSale({
      product_id,
      quantity_missed,
      customer_feedback,
      urgency_level: urgency_level || 'medium'
    });

    await lostSale.save();

    // Populate product details for response
    await lostSale.populate('product_id', 'name current_stock reorder_threshold');

    res.status(201).json({
      success: true,
      message: 'Lost sale recorded successfully',
      data: lostSale,
      impact_analysis: {
        product_name: product.name,
        current_stock: product.current_stock,
        reorder_threshold: product.reorder_threshold,
        requires_immediate_attention: product.current_stock <= product.reorder_threshold
      }
    });

  } catch (error) {
    console.error('Lost sale logging error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to log lost sale',
      error: error.message
    });
  }
};

// Upload and process invoice
const uploadInvoice = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No invoice image uploaded'
      });
    }

    // Process OCR
    const ocrResult = await processInvoiceOCR(req.file.path);

    // Find matching products and update stock
    const updatedProducts = [];
    const unmatchedItems = [];

    for (const item of ocrResult.items) {
      // Try to find product by name (fuzzy matching could be implemented here)
      const product = await Product.findOne({ 
        name: { $regex: new RegExp(item.name, 'i') } 
      });

      if (product) {
        // Update stock
        product.current_stock += item.quantity;
        await product.save();
        
        updatedProducts.push({
          product_id: product._id,
          product_name: product.name,
          quantity_added: item.quantity,
          new_stock: product.current_stock,
          unit_price: item.unit_price
        });
      } else {
        unmatchedItems.push({
          name: item.name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          reason: 'Product not found in inventory'
        });
      }
    }

    // Create invoice record
    const invoice = new Invoice({
      invoice_number: ocrResult.invoice_number,
      date: new Date(ocrResult.date),
      items_added: updatedProducts.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity_added,
        unit_price: item.unit_price
      })),
      total_amount: ocrResult.total_amount,
      supplier_name: ocrResult.supplier_name,
      ocr_confidence: ocrResult.confidence
    });

    await invoice.save();

    res.status(200).json({
      success: true,
      message: 'Invoice processed successfully',
      data: {
        invoice_number: ocrResult.invoice_number,
        total_amount: ocrResult.total_amount,
        ocr_confidence: ocrResult.confidence,
        updated_products: updatedProducts,
        unmatched_items: unmatchedItems,
        processing_summary: {
          items_processed: ocrResult.items.length,
          products_updated: updatedProducts.length,
          unmatched_count: unmatchedItems.length
        }
      }
    });

  } catch (error) {
    console.error('Invoice upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process invoice',
      error: error.message
    });
  }
};

// Get dashboard alerts
const getDashboardAlerts = async (req, res) => {
  try {
    const currentDate = new Date();
    const threeDaysAgo = new Date(currentDate.getTime() - (3 * 24 * 60 * 60 * 1000));

    // Find products at or below reorder threshold
    const lowStockProducts = await Product.find({
      current_stock: { $lte: { $expr: { $ref: 'reorder_threshold' } } }
    }).exec();

    // Find products with recent lost sales (indicating demand)
    const recentLostSales = await LostSale.find({
      date: { $gte: threeDaysAgo }
    }).populate('product_id', 'name current_stock reorder_threshold distributor_phone')
      .sort({ date: -1 });

    // Categorize alerts by urgency
    const criticalAlerts = lowStockProducts.filter(product => 
      product.current_stock === 0
    );

    const urgentAlerts = lowStockProducts.filter(product => 
      product.current_stock > 0 && product.current_stock <= (product.reorder_threshold * 0.5)
    );

    const warningAlerts = lowStockProducts.filter(product => 
      product.current_stock > (product.reorder_threshold * 0.5) && 
      product.current_stock <= product.reorder_threshold
    );

    // Analyze lost sales patterns
    const lostSalesAnalysis = {};
    recentLostSales.forEach(sale => {
      const productId = sale.product_id._id.toString();
      if (!lostSalesAnalysis[productId]) {
        lostSalesAnalysis[productId] = {
          product: sale.product_id,
          total_missed: 0,
          frequency: 0
        };
      }
      lostSalesAnalysis[productId].total_missed += sale.quantity_missed;
      lostSalesAnalysis[productId].frequency += 1;
    });

    const demandAlerts = Object.values(lostSalesAnalysis).filter(analysis => 
      analysis.frequency >= 2 || analysis.total_missed >= 5
    );

    res.status(200).json({
      success: true,
      message: 'Dashboard alerts retrieved successfully',
      data: {
        summary: {
          total_alerts: criticalAlerts.length + urgentAlerts.length + warningAlerts.length + demandAlerts.length,
          critical_count: criticalAlerts.length,
          urgent_count: urgentAlerts.length,
          warning_count: warningAlerts.length,
          demand_alerts_count: demandAlerts.length
        },
        alerts: {
          critical: criticalAlerts.map(product => ({
            ...product.toObject(),
            alert_type: 'CRITICAL',
            message: 'Out of stock - Immediate reorder required'
          })),
          urgent: urgentAlerts.map(product => ({
            ...product.toObject(),
            alert_type: 'URGENT',
            message: 'Very low stock - Reorder within 24 hours'
          })),
          warning: warningAlerts.map(product => ({
            ...product.toObject(),
            alert_type: 'WARNING',
            message: 'Low stock - Plan reorder soon'
          })),
          demand: demandAlerts.map(analysis => ({
            ...analysis.product.toObject(),
            alert_type: 'HIGH_DEMAND',
            message: `High demand detected - ${analysis.frequency} lost sales in 3 days`,
            missed_sales: analysis.total_missed
          }))
        },
        recent_lost_sales: recentLostSales.slice(0, 10) // Last 10 lost sales
      }
    });

  } catch (error) {
    console.error('Dashboard alerts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard alerts',
      error: error.message
    });
  }
};

// Generate WhatsApp reorder URL
const generateWhatsAppReorder = async (req, res) => {
  try {
    const { productId } = req.params;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const whatsappURL = generateWhatsAppURL(
      product.distributor_phone,
      product.name,
      product.current_stock,
      product.reorder_threshold
    );

    res.status(200).json({
      success: true,
      message: 'WhatsApp reorder URL generated successfully',
      data: {
        product_name: product.name,
        current_stock: product.current_stock,
        reorder_threshold: product.reorder_threshold,
        distributor_phone: product.distributor_phone,
        whatsapp_url: whatsappURL,
        suggested_order_quantity: Math.max(product.reorder_threshold * 2, 10) // Suggest 2x threshold or minimum 10
      }
    });

  } catch (error) {
    console.error('WhatsApp URL generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate WhatsApp reorder URL',
      error: error.message
    });
  }
};

module.exports = {
  initializeShop,
  logLostSale,
  uploadInvoice,
  getDashboardAlerts,
  generateWhatsAppReorder
};