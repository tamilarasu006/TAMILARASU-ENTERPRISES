const prisma = require('../prisma');

const getAllFarmerProducts = async (req, res) => {
  try {
    const products = await prisma.farmerProduct.findMany({
      include: {
        images: true,
        farmer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json({ success: true, data: products });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch farmer products' });
  }
};

const updateFarmerProductStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'PROCURED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const updatedProduct = await prisma.farmerProduct.update({
      where: { id },
      data: { status }
    });

    res.json({ success: true, message: `Product status updated to ${status}`, data: updatedProduct });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to update product status' });
  }
};

const createEnquiry = async (req, res) => {
  try {
    const { farmerProductId, reqQuantity, targetPrice, reqDeliveryDate, deliveryLoc, reqGrade, packagingReq, message } = req.body;
    
    const product = await prisma.farmerProduct.findUnique({ where: { id: farmerProductId } });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const enquiryNumber = 'ENQ-' + Math.random().toString(36).substr(2, 6).toUpperCase();

    const enquiry = await prisma.productEnquiry.create({
      data: {
        enquiryNumber,
        farmerProductId,
        farmerId: product.farmerId,
        reqQuantity: Number(reqQuantity),
        targetPrice: Number(targetPrice),
        reqDeliveryDate: reqDeliveryDate ? new Date(reqDeliveryDate) : null,
        deliveryLoc,
        reqGrade,
        packagingReq,
        status: 'SENT',
        messages: message ? {
          create: {
            senderId: req.user.id, // Admin ID
            message
          }
        } : undefined
      }
    });

    // Update product status to indicate enquiry
    await prisma.farmerProduct.update({
      where: { id: farmerProductId },
      data: { status: 'ENQUIRY_SENT' }
    });

    res.json({ success: true, message: 'Enquiry sent successfully', data: enquiry });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to create enquiry' });
  }
};

const getAdminEnquiries = async (req, res) => {
  try {
    const enquiries = await prisma.productEnquiry.findMany({
      include: {
        farmerProduct: true,
        farmer: { select: { name: true, phone: true } },
        messages: { orderBy: { createdAt: 'asc' } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json({ success: true, data: enquiries });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Failed to fetch enquiries' });
  }
};

module.exports = {
  getAllFarmerProducts,
  updateFarmerProductStatus,
  createEnquiry,
  getAdminEnquiries
};
