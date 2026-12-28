
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');

const {
    createListing,
    getAllListings,
    getMyListings,
    updateDonorLocation
} = require('../controllers/listingController');

router.post('/', authMiddleware, createListing);
router.get('/all', authMiddleware, getAllListings);
router.get('/mine', authMiddleware, getMyListings);

// Save donor GPS coordinates
router.put('/location', authMiddleware, updateDonorLocation);

module.exports = router;
