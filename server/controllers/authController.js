
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();

// REGISTER
const register = async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            password,
            role,
            locationLat,
            locationLng,
        } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                message: 'Required fields are missing',
            });
        }

        if (!['DONOR', 'NGO', 'AGENT', 'ADMIN'].includes(role)) {
            return res.status(400).json({
                message: 'Invalid role',
            });
        }

        const existing = await prisma.user.findUnique({
            where: { email },
        });

        if (existing) {
            return res.status(400).json({
                message: 'Email already registered',
            });
        }

        const validLocation =
            typeof locationLat === 'number' &&
            typeof locationLng === 'number' &&
            Number.isFinite(locationLat) &&
            Number.isFinite(locationLng) &&
            locationLat >= -90 &&
            locationLat <= 90 &&
            locationLng >= -180 &&
            locationLng <= 180;

        const passwordHash = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                name,
                email,
                phone: phone || null,
                passwordHash,
                role,
                locationLat: validLocation ? locationLat : null,
                locationLng: validLocation ? locationLng : null,
            },
        });

        // CREATE DONOR PROFILE
        if (role === 'DONOR') {
            await prisma.donor.create({
                data: {
                    userId: user.id,
                    donorType: 'RESTAURANT',
                    orgName: name,
                    trustScore: 5.0,
                },
            });
        }

        // CREATE NGO PROFILE
        if (role === 'NGO') {
            await prisma.nGOReceiver.create({
                data: {
                    userId: user.id,
                    ngoName: name,
                    capacityPerDay: 100,
                    foodPreferences: [],
                    isVerified: false,
                },
            });
        }

        // CREATE DELIVERY AGENT PROFILE
        if (role === 'AGENT') {
            await prisma.deliveryAgent.create({
                data: {
                    userId: user.id,
                    vehicleType: 'BIKE',
                    isAvailable: true,
                    rating: 5.0,
                    currentLat: validLocation ? locationLat : null,
                    currentLng: validLocation ? locationLng : null,
                },
            });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(201).json({
            message: 'Registered successfully',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });

    } catch (err) {
        console.error('Registration error:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
};


// LOGIN
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            return res.status(400).json({
                message: 'User not found',
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isMatch) {
            return res.status(400).json({
                message: 'Invalid password',
            });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });

    } catch (err) {
        console.error('Login error:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
};


// UPDATE USER LOCATION
const updateLocation = async (req, res) => {
    try {
        const { latitude, longitude } = req.body;
        const userId = req.user.id;

        if (
            typeof latitude !== 'number' ||
            typeof longitude !== 'number' ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                message: 'Valid latitude and longitude are required',
            });
        }

        await prisma.user.update({
            where: { id: userId },
            data: {
                locationLat: latitude,
                locationLng: longitude,
            },
        });

        // Also update delivery agent's current location
        if (req.user.role === 'AGENT') {
            await prisma.deliveryAgent.updateMany({
                where: { userId },
                data: {
                    currentLat: latitude,
                    currentLng: longitude,
                },
            });
        }

        return res.json({
            message: 'Location updated successfully',
            latitude,
            longitude,
        });

    } catch (err) {
        console.error('Location update error:', err);

        return res.status(500).json({
            message: 'Unable to update location',
        });
    }
};


// EXPORT CONTROLLERS
module.exports = {
    register,
    login,
    updateLocation,
};
