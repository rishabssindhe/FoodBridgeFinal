
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// ==========================================
// CALCULATE DISTANCE (HAVERSINE)
// ==========================================

const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371;

    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
};

// ==========================================
// FIND NEAREST NGO THAT HAS NOT BEEN NOTIFIED
// ==========================================

const findBestNGO = async (listingId, donorLat, donorLng) => {
    // Find NGOs that have already received this listing
    const previousMatches = await prisma.match.findMany({
        where: { listingId },
        select: { ngoId: true },
    });

    const excludedNGOIds = previousMatches.map(match => match.ngoId);

    // Get remaining NGOs with their user locations
    const ngos = await prisma.nGOReceiver.findMany({
        where: {
            id: {
                notIn: excludedNGOIds,
            },
        },
        include: {
            user: true,
        },
    });

    console.log('TOTAL ELIGIBLE NGOS:', ngos.length);

    // Only use NGOs with valid coordinates
    const ngosWithLocation = ngos.filter(ngo => {
        const lat = ngo.user?.locationLat;
        const lng = ngo.user?.locationLng;

        return (
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180
        );
    });

    if (ngosWithLocation.length === 0) {
        console.log('⚠️ No eligible NGOs with valid locations');
        return null;
    }

    let bestNGO = null;
    let shortestDistance = Infinity;

    for (const ngo of ngosWithLocation) {
        const distance = calculateDistance(
            donorLat,
            donorLng,
            ngo.user.locationLat,
            ngo.user.locationLng
        );

        console.log(
            `NGO ${ngo.ngoName}: ${distance.toFixed(2)} km`
        );

        if (distance < shortestDistance) {
            shortestDistance = distance;
            bestNGO = ngo;
        }
    }

    if (bestNGO) {
        console.log(
            `📍 Nearest eligible NGO: ${bestNGO.ngoName} (${shortestDistance.toFixed(2)} km)`
        );
    }

    return bestNGO;
};

// ==========================================
// TRIGGER MATCH + NOTIFICATION
// ==========================================

const triggerMatch = async (listingId, donorUserId, io) => {
    try {
        const listing = await prisma.foodListing.findUnique({
            where: { id: listingId },
            include: {
                donor: {
                    include: {
                        user: true,
                    },
                },
            },
        });

        if (!listing) {
            console.log('❌ Listing not found:', listingId);
            return null;
        }

        // Keep listing available while NGOs are being contacted
        if (listing.status !== 'LISTED') {
            console.log(
                `⚠️ Listing ${listingId} is ${listing.status}; matching stopped`
            );
            return null;
        }

        // Check expiry
        const expiryTime = new Date(
            listing.createdAt.getTime() +
            listing.expiryHours * 60 * 60 * 1000
        );

        if (new Date() >= expiryTime) {
            await prisma.foodListing.update({
                where: { id: listingId },
                data: { status: 'EXPIRED' },
            });

            console.log('⏰ Listing expired:', listingId);
            return null;
        }

        // Use actual donor coordinates
        const donor = listing.donor?.user;

        if (
            !donor ||
            !Number.isFinite(donor.locationLat) ||
            !Number.isFinite(donor.locationLng)
        ) {
            console.log(
                '⚠️ Donor location unavailable. Cannot find nearest NGO.'
            );
            return null;
        }

        const donorLat = donor.locationLat;
        const donorLng = donor.locationLng;

        // Find nearest NGO not previously notified
        const bestNGO = await findBestNGO(
            listingId,
            donorLat,
            donorLng
        );

        if (!bestNGO) {
            console.log(
                '⚠️ No more eligible NGOs for listing:',
                listingId
            );
            return null;
        }

        // Recheck listing before creating match
        const latestListing = await prisma.foodListing.findUnique({
            where: { id: listingId },
        });

        if (!latestListing || latestListing.status !== 'LISTED') {
            console.log('⚠️ Listing is no longer available');
            return null;
        }

        const latestExpiry = new Date(
            latestListing.createdAt.getTime() +
            latestListing.expiryHours * 60 * 60 * 1000
        );

        if (new Date() >= latestExpiry) {
            await prisma.foodListing.update({
                where: { id: listingId },
                data: { status: 'EXPIRED' },
            });

            console.log('⏰ Listing expired before match creation');
            return null;
        }

        // Create a pending match
        const match = await prisma.match.create({
            data: {
                listingId,
                ngoId: bestNGO.id,
                status: 'PENDING',
            },
        });

        // IMPORTANT:
        // Do not change listing status here.
        // It remains LISTED until an NGO accepts.

        console.log(
            `✅ Match created: Listing ${listingId} → NGO ${bestNGO.ngoName}`
        );

        // Send real-time notification
        if (io) {
            io.to(`ngo_${bestNGO.id}`).emit('new_match', {
                matchId: match.id,
                listingId: listing.id,
                ngoId: bestNGO.id,
                foodTypes: listing.foodTypes,
                quantityKg: listing.quantityKg,
                status: 'PENDING',
                message: 'A new food donation has been matched with your NGO.',
            });

            console.log(
                `🔔 Notification sent to NGO: ${bestNGO.ngoName}`
            );
        } else {
            console.warn(
                '⚠️ Socket.IO instance not provided'
            );
        }

        return {
            ...match,
            ngo: bestNGO,
        };

    } catch (err) {
        console.error('❌ Match error:', err);
        return null;
    }
};

module.exports = {
    triggerMatch,
};
