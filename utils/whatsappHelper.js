/**
 * Generate WhatsApp URL for restock orders
 */
const generateWhatsAppURL = (distributorPhone, productName, currentStock, reorderThreshold) => {
  // Remove +91 if present and ensure proper formatting
  const cleanPhone = distributorPhone.replace(/^\+91/, '');
  const formattedPhone = `91${cleanPhone}`;
  
  // Create professional restock message
  const message = `Hello! 🙏

I hope you're doing well. This is from RK Book Store.

📦 *RESTOCK REQUEST*
Product: ${productName}
Current Stock: ${currentStock} units
Reorder Level: ${reorderThreshold} units

We need to restock this item urgently. Could you please let me know:
1. Current availability
2. Minimum order quantity
3. Expected delivery time
4. Best price for bulk order

Thank you for your continued support! 🙏

Best regards,
RK Book Store Management`;

  // Encode the message for URL
  const encodedMessage = encodeURIComponent(message);
  
  // Generate WhatsApp URL
  const whatsappURL = `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
  
  return whatsappURL;
};

/**
 * Generate bulk order WhatsApp URL for multiple products
 */
const generateBulkOrderWhatsAppURL = (distributorPhone, products) => {
  const cleanPhone = distributorPhone.replace(/^\+91/, '');
  const formattedPhone = `91${cleanPhone}`;
  
  let productList = '';
  products.forEach((product, index) => {
    productList += `${index + 1}. ${product.name} - Current: ${product.current_stock}, Need: ${product.suggested_order}\n`;
  });
  
  const message = `Hello! 🙏

*BULK RESTOCK REQUEST* from RK Book Store

We need to restock the following items:

${productList}

Please share:
- Availability status
- Best bulk pricing
- Delivery timeline
- Payment terms

Thank you! 🙏

RK Book Store`;

  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${formattedPhone}?text=${encodedMessage}`;
};

module.exports = {
  generateWhatsAppURL,
  generateBulkOrderWhatsAppURL
};