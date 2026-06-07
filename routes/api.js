const express = require('express');
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');
const inventoryController = require('../controllers/inventoryController');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'invoice-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({ 
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Validation middleware
const validateLostSale = [
  body('product_id').isMongoId().withMessage('Valid product ID is required'),
  body('quantity_missed').isInt({ min: 1 }).withMessage('Quantity missed must be at least 1'),
  body('customer_feedback').optional().isLength({ max: 200 }).withMessage('Customer feedback cannot exceed 200 characters'),
  body('urgency_level').optional().isIn(['low', 'medium', 'high']).withMessage('Urgency level must be low, medium, or high')
];

// Routes
router.post('/initialize-shop', inventoryController.initializeShop);

router.post('/lost-sale', validateLostSale, inventoryController.logLostSale);

router.post('/upload-invoice', 
  upload.single('invoice'), 
  inventoryController.uploadInvoice
);

router.get('/dashboard-alerts', inventoryController.getDashboardAlerts);

router.get('/generate-whatsapp/:productId', inventoryController.generateWhatsAppReorder);

// Additional utility routes

// Get all products
router.get('/products', async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve products',
      error: error.message
    });
  }
});

// Get single product
router.get('/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    res.json({
      success: true,
      data: product
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve product',
      error: error.message
    });
  }
});

// Update product stock manually
router.patch('/products/:id/stock', 
  body('current_stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  async (req, res) => {
    try {
      const { current_stock } = req.body;
      
      const product = await Product.findByIdAndUpdate(
        req.params.id,
        { current_stock },
        { new: true, runValidators: true }
      );

      if (!product) {
        return res.status(404).json({
          success: false,
          message: 'Product not found'
        });
      }

      res.json({
        success: true,
        message: 'Stock updated successfully',
        data: product
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to update stock',
        error: error.message
      });
    }
  }
);

// Get lost sales history
router.get('/lost-sales', async (req, res) => {
  try {
    const { product_id, days = 30 } = req.query;
    
    let filter = {};
    if (product_id) {
      filter.product_id = product_id;
    }
    
    const dateLimit = new Date();
    dateLimit.setDate(dateLimit.getDate() - parseInt(days));
    filter.date = { $gte: dateLimit };

    const lostSales = await LostSale.find(filter)
      .populate('product_id', 'name current_stock')
      .sort({ date: -1 })
      .limit(100);

    res.json({
      success: true,
      data: lostSales,
      filter_applied: filter
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve lost sales',
      error: error.message
    });
  }
});

module.exports = router;