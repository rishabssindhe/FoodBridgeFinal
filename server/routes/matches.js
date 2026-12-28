
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { PrismaClient } = require('@prisma/client');
const { triggerMatch } = require('../controllers/matchController');

const prisma = new PrismaClient();

// ==========================================
// NGO RESPONDS TO A MATCH
// ==========================================

router.patch('/:matchId/respond', authMiddleware, async (req, res) => {
    try {
        const { status } = req.body;

        if (!['ACCEPTED', 'DECLINED'].includes(status)) {
            return res.status(400).json({
                message: 'Invalid match status',
            });
        }

        const ngo = await prisma.nGOReceiver.findUnique({
            where: { userId: req.user.id },
        });

        if (!ngo) {
            return res.status(403).json({
                message: 'Only NGOs can respond to matches',
            });
        }

        // Verify that this match belongs to the logged-in NGO
        const existingMatch = await prisma.match.findUnique({
            where: { id: req.params.matchId },
            include: { listing: true },
        });

        if (!existingMatch || existingMatch.ngoId !== ngo.id) {
            return res.status(404).json({
                message: 'Match not found',
            });
        }

        if (existingMatch.status !== 'PENDING') {
            return res.status(400).json({
                message: 'This match has already been answered',
            });
        }

        if (existingMatch.listing.status !== 'LISTED') {
            return res.status(400).json({
                message: 'This listing is no longer available',
            });
        }

        // ======================================
        // DECLINE OR ACCEPT TRANSACTION
        // ======================================

        const result = await prisma.$transaction(async (tx) => {
            // Recheck match status inside transaction
            const currentMatch = await tx.match.findUnique({
                where: { id: existingMatch.id },
                include: { listing: true },
            });

            if (
                !currentMatch ||
                currentMatch.status !== 'PENDING' ||
                currentMatch.listing.status !== 'LISTED'
            ) {
                throw new Error('MATCH_ALREADY_PROCESSED');
            }

            // Record NGO response
            const updatedMatch = await tx.match.update({
                where: { id: currentMatch.id },
                data: {
                    status,
                    respondedAt: new Date(),
                },
            });

            // DECLINED: Keep listing LISTED for the next NGO
            if (status === 'DECLINED') {
                return {
                    match: updatedMatch,
                    agentAssigned: false,
                };
            }

            // ACCEPTED: Find an available agent
            const listing = currentMatch.listing;

            const suitableAgent = await tx.deliveryAgent.findFirst({
                where: {
                    isAvailable: true,
                    vehicleType: listing.vehicleNeeded,
                },
            });

            const anyAgent = suitableAgent || await tx.deliveryAgent.findFirst({
                where: { isAvailable: true },
            });

            // Mark listing as matched after NGO acceptance
            await tx.foodListing.update({
                where: { id: listing.id },
                data: { status: 'MATCHED' },
            });

            if (!anyAgent) {
                console.log('⚠️ No delivery agent available right now');

                return {
                    match: updatedMatch,
                    agentAssigned: false,
                };
            }

            // Create delivery and mark agent unavailable
            await tx.delivery.create({
                data: {
                    matchId: updatedMatch.id,
                    agentId: anyAgent.id,
                    status: 'ASSIGNED',
                },
            });

            await tx.deliveryAgent.update({
                where: { id: anyAgent.id },
                data: { isAvailable: false },
            });

            return {
                match: updatedMatch,
                agentAssigned: true,
            };
        });

        // ======================================
        // REJECTION: FIND NEXT NEAREST NGO
        // ======================================

        if (status === 'DECLINED') {
            console.log(
                `❌ NGO ${ngo.ngoName} declined listing ${result.match.listingId}`
            );

            console.log('🔄 Searching for next eligible NGO...');

            const io = req.app.get('io');

            const nextMatch = await triggerMatch(
                result.match.listingId,
                null,
                io
            );

            if (nextMatch) {
                console.log(
                    `✅ Next NGO assigned: ${nextMatch.ngo?.ngoName || nextMatch.ngoId}`
                );
            } else {
                console.log(
                    '⚠️ No more eligible NGOs available for this listing'
                );
            }

            return res.json({
                message: 'Match declined. Next NGO search completed.',
                match: result.match,
                nextMatchCreated: Boolean(nextMatch),
            });
        }

        // ======================================
        // ACCEPTANCE RESPONSE
        // ======================================

        console.log(`✅ NGO ${ngo.ngoName} accepted listing`);

        if (result.agentAssigned) {
            console.log('✅ Delivery agent assigned');
        }

        return res.json({
            message: result.agentAssigned
                ? 'Match accepted and delivery agent assigned'
                : 'Match accepted. No delivery agent is currently available.',
            match: result.match,
            agentAssigned: result.agentAssigned,
        });

    } catch (err) {
        console.error('Match response error:', err);

        if (err.message === 'MATCH_ALREADY_PROCESSED') {
            return res.status(400).json({
                message: 'This match has already been answered or the listing is unavailable',
            });
        }

        return res.status(500).json({
            message: 'Server error while responding to match',
        });
    }
});

// ==========================================
// GET MATCHES FOR NGO
// ==========================================

router.get('/my-matches', authMiddleware, async (req, res) => {
    try {
        const ngo = await prisma.nGOReceiver.findUnique({
            where: { userId: req.user.id },
        });

        if (!ngo) {
            return res.status(400).json({
                message: 'NGO profile not found',
            });
        }

        const matches = await prisma.match.findMany({
            where: { ngoId: ngo.id },
            include: {
                listing: {
                    include: {
                        donor: {
                            include: { user: true },
                        },
                    },
                },
                delivery: true,
            },
            orderBy: { notifiedAt: 'desc' },
        });

        return res.json(matches);

    } catch (err) {
        console.error('Get NGO matches error:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
});

// ==========================================
// GET NGO PROFILE
// ==========================================

router.get('/profile', authMiddleware, async (req, res) => {
    try {
        const ngo = await prisma.nGOReceiver.findUnique({
            where: { userId: req.user.id },
            include: { user: true },
        });

        if (!ngo) {
            return res.status(404).json({
                message: 'NGO profile not found',
            });
        }

        return res.json(ngo);

    } catch (err) {
        console.error('Get NGO profile error:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
});

// ==========================================
// UPDATE NGO PROFILE
// ==========================================

router.put('/profile', authMiddleware, async (req, res) => {
    try {
        const {
            ngoName,
            capacityPerDay,
            foodPreferences,
            nightOperations,
            locationLat,
            locationLng,
        } = req.body;

        const capacity = Number.parseInt(capacityPerDay, 10);

        if (!Number.isInteger(capacity) || capacity < 0) {
            return res.status(400).json({
                message: 'Invalid daily capacity',
            });
        }

        if (!Array.isArray(foodPreferences)) {
            return res.status(400).json({
                message: 'Food preferences must be an array',
            });
        }

        const ngo = await prisma.nGOReceiver.update({
            where: { userId: req.user.id },
            data: {
                ngoName,
                capacityPerDay: capacity,
                foodPreferences,
                nightOperations: Boolean(nightOperations),
            },
        });

        const lat = Number(locationLat);
        const lng = Number(locationLng);

        if (
            locationLat !== undefined &&
            locationLng !== undefined &&
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180
        ) {
            await prisma.user.update({
                where: { id: req.user.id },
                data: {
                    locationLat: lat,
                    locationLng: lng,
                },
            });
        }

        return res.json({
            message: 'Profile updated successfully',
            ngo,
        });

    } catch (err) {
        console.error('Update NGO profile error:', err);

        return res.status(500).json({
            message: 'Server error',
        });
    }
});

module.exports = router;
