
const { PrismaClient } = require('@prisma/client');
const selectVehicle = require('../utils/vehicleSelector');
const { triggerMatch } = require('./matchController');

const prisma = new PrismaClient();


// ==========================================
// HELPER: EXPIRE OLD LISTINGS
// ==========================================

const expireOldListings = async () => {
    try {
        const now = new Date();

        const listings = await prisma.foodListing.findMany({
            where: {
                status: 'LISTED',
            },
        });

        for (const listing of listings) {
            const expiryTime = new Date(
                listing.createdAt.getTime() +
                listing.expiryHours * 60 * 60 * 1000
            );

            if (now >= expiryTime) {
                await prisma.foodListing.update({
                    where: {
                        id: listing.id,
                    },
                    data: {
                        status: 'EXPIRED',
                    },
                });

                console.log(`⏰ Listing ${listing.id} expired`);
            }
        }

    } catch (err) {
        console.error('❌ Error checking listing expiry:', err);
    }
};


// ==========================================
// CREATE LISTING
// ==========================================

const createListing = async (req, res) => {
    try {
        const {
            foodTypes,
            quantityKg,
            pickupTiming,
            expiryHours,
            photoUrl,
        } = req.body;

        const userId = req.user.id;

        const donor = await prisma.donor.findUnique({
            where: {
                userId,
            },
        });

        if (!donor) {
            return res.status(400).json({
                message: 'Donor profile not found. Please complete your profile.',
            });
        }

        const expiry = Number(expiryHours);

        if (!Number.isFinite(expiry) || expiry <= 0) {
            return res.status(400).json({
                message: 'Expiry time must be greater than 0 hours.',
            });
        }

        const quantity = parseFloat(quantityKg);

        if (!Number.isFinite(quantity) || quantity <= 0) {
            return res.status(400).json({
                message: 'Quantity must be greater than 0.',
            });
        }

        const vehicleNeeded = selectVehicle(quantity);

        const listing = await prisma.foodListing.create({
            data: {
                donorId: donor.id,
                foodTypes,
                quantityKg: quantity,
                pickupTiming,
                expiryHours: expiry,
                photoUrl,
                vehicleNeeded,
                status: 'LISTED',
            },
        });

        console.log('🍱 NEW FOOD LISTING:', listing.id);

        console.log(
            '⏰ EXPIRY:',
            new Date(
                listing.createdAt.getTime() +
                expiry * 60 * 60 * 1000
            )
        );

        // Start NGO matching without delaying the listing response.
        triggerMatch(
            listing.id,
            userId,
            req.app.get('io')
        );

        return res.status(201).json({
            message: 'Listing created and matching in progress!',
            listing,
            vehicleNeeded,
        });

    } catch (err) {
        console.error('❌ CREATE LISTING ERROR:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
};


// ==========================================
// SAVE DONOR LOCATION
// PUT /api/listings/location
// ==========================================

const updateDonorLocation = async (req, res) => {
    try {
        const userId = req.user.id;
        const { lat, lng } = req.body;

        if (req.user.role !== 'DONOR') {
            return res.status(403).json({
                message: 'Only donors can update this location.',
            });
        }

        if (
            lat === undefined || lat === null || lat === '' ||
            lng === undefined || lng === null || lng === ''
        ) {
            return res.status(400).json({
                message: 'Latitude and longitude are required.',
            });
        }

        const latitude = Number(lat);
        const longitude = Number(lng);

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                message: 'Invalid GPS coordinates.',
            });
        }

        const donor = await prisma.donor.findUnique({
            where: {
                userId,
            },
        });

        if (!donor) {
            return res.status(404).json({
                message: 'Donor profile not found.',
            });
        }

        await prisma.user.update({
            where: {
                id: userId,
            },
            data: {
                locationLat: latitude,
                locationLng: longitude,
            },
        });

        console.log('📍 DONOR LOCATION SAVED:', latitude, longitude);

        return res.json({
            message: 'Donor location saved successfully.',
            location: {
                lat: latitude,
                lng: longitude,
            },
        });

    } catch (err) {
        console.error('❌ UPDATE DONOR LOCATION ERROR:', err);

        return res.status(500).json({
            message: 'Could not save donor location.',
        });
    }
};


// ==========================================
// GET MY LISTINGS
// ==========================================

const getMyListings = async (req, res) => {
    try {
        await expireOldListings();

        const donor = await prisma.donor.findUnique({
            where: {
                userId: req.user.id,
            },
        });

        if (!donor) {
            return res.status(400).json({
                message: 'Donor profile not found',
            });
        }

        const listings = await prisma.foodListing.findMany({
            where: {
                donorId: donor.id,
            },

            orderBy: {
                createdAt: 'desc',
            },

            include: {
                matches: {
                    include: {
                        delivery: true,
                        ngo: {
                            include: {
                                user: true,
                            },
                        },
                    },
                },
            },
        });

        return res.json(listings);

    } catch (err) {
        console.error('❌ GET MY LISTINGS ERROR:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
};


// ==========================================
// GET ALL LISTINGS
// ==========================================

const getAllListings = async (req, res) => {
    try {
        await expireOldListings();

        const listings = await prisma.foodListing.findMany({
            orderBy: {
                createdAt: 'desc',
            },

            include: {
                donor: {
                    include: {
                        user: true,
                    },
                },

                matches: true,
            },
        });

        return res.json(listings);

    } catch (err) {
        console.error('❌ GET ALL LISTINGS ERROR:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
};


module.exports = {
    createListing,
    getAllListings,
    getMyListings,
    updateDonorLocation,
};
