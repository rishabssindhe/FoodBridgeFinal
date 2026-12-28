
const express = require('express');
const router = express.Router();

const {
    register,
    login,
    updateLocation,
} = require('../controllers/authController');

const authMiddleware = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
console.log('register:', typeof register);
console.log('login:', typeof login);
console.log('updateLocation:', typeof updateLocation);
console.log('authMiddleware:', typeof authMiddleware);
router.patch('/location', authMiddleware, updateLocation);

module.exports = router;
