const express = require('express');
const router = express.Router();
const { getAllFarmerProducts, updateFarmerProductStatus, createEnquiry, getAdminEnquiries } = require('../controllers/adminFarmer.controller');
const { authenticateUser, requireAdmin } = require('../middleware/auth.middleware');

router.use(authenticateUser, requireAdmin);

router.get('/products', getAllFarmerProducts);
router.patch('/products/:id/status', updateFarmerProductStatus);

// Enquiries
router.post('/enquiries', createEnquiry);
router.get('/enquiries', getAdminEnquiries);

module.exports = router;
