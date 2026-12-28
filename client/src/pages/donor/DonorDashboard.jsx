
import { useCallback, useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { io } from 'socket.io-client';
import LiveMap from '../../components/LiveMap';

export default function DonorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [agentLocation, setAgentLocation] = useState(null);
  const [activeDeliveryId, setActiveDeliveryId] = useState(null);
  const [deliveryStatus, setDeliveryStatus] = useState(null);
  const [donorLocation, setDonorLocation] = useState(null);

  const socketRef = useRef(null);
  const activeDeliveryIdRef = useRef(null);
  const lastLocationSaveRef = useRef(0);
  const locationSaveInProgressRef = useRef(false);
  const pendingLocationRef = useRef(null);

  useEffect(() => {
    activeDeliveryIdRef.current = activeDeliveryId;
  }, [activeDeliveryId]);

  const fetchListings = async () => {
    try {
      const res = await api.get('/listings/mine');
      setListings(res.data);
    } catch (err) {
      console.error('Failed to fetch listings:', err);
    }
  };

  // Save donor GPS coordinates to PostgreSQL.
  const saveDonorLocation = useCallback(async (lat, lng) => {
    const now = Date.now();

    if (
      lastLocationSaveRef.current !== 0 &&
      now - lastLocationSaveRef.current < 60000
    ) {
      return;
    }

    if (locationSaveInProgressRef.current) {
      pendingLocationRef.current = { lat, lng };
      return;
    }

    const persistLocation = async (location) => {
      locationSaveInProgressRef.current = true;

      try {
        await api.put('/listings/location', {
          lat: location.lat,
          lng: location.lng,
        });

        lastLocationSaveRef.current = Date.now();
        console.log(
          'Donor location saved:',
          location.lat,
          location.lng
        );
      } catch (err) {
        console.error(
          'Failed to save donor location:',
          err.response?.data || err.message
        );
      } finally {
        locationSaveInProgressRef.current = false;

        const pending = pendingLocationRef.current;
        pendingLocationRef.current = null;

        if (
          pending &&
          Date.now() - lastLocationSaveRef.current >= 60000
        ) {
          void persistLocation(pending);
        }
      }
    };

    await persistLocation({ lat, lng });
  }, []);

  // Get donor GPS location.
  useEffect(() => {
    if (!navigator.geolocation) {
      console.error('Geolocation unavailable');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        setDonorLocation({ lat, lng });
        saveDonorLocation(lat, lng);
      },
      (error) => {
        console.error('Donor location error:', error.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 20000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [saveDonorLocation]);

  // Socket.IO connection and live delivery updates.
  useEffect(() => {
    const socket = io(
      process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000',
      {
        transports: ['websocket', 'polling'],
      }
    );

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Donor socket connected:', socket.id);

      const deliveryId = activeDeliveryIdRef.current;

      if (deliveryId) {
        socket.emit('join_delivery', deliveryId);
      }
    });

    socket.on('location_update', ({ deliveryId, lat, lng }) => {
      const latitude = Number(lat);
      const longitude = Number(lng);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude)
      ) {
        return;
      }

      const currentDeliveryId = activeDeliveryIdRef.current;

      if (
        currentDeliveryId &&
        deliveryId &&
        String(deliveryId) !== String(currentDeliveryId)
      ) {
        return;
      }

      setAgentLocation({
        lat: latitude,
        lng: longitude,
      });
    });

    socket.on('delivery_status_update', ({ deliveryId, status }) => {
      const currentDeliveryId = activeDeliveryIdRef.current;

      if (
        currentDeliveryId &&
        deliveryId &&
        String(deliveryId) !== String(currentDeliveryId)
      ) {
        return;
      }

      setDeliveryStatus(status);

      if (status === 'PICKED_UP') {
        setAgentLocation(null);
      }

      if (status === 'DELIVERED') {
        setAgentLocation(null);
        setActiveDeliveryId(null);
        activeDeliveryIdRef.current = null;
      }

      fetchListings();
    });

    socket.on('disconnect', (reason) => {
      console.log('Donor socket disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('Donor socket error:', error.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    fetchListings();
  }, []);

  // Find active delivery.
  useEffect(() => {
    const activeListing = listings.find((listing) => {
      const delivery = listing.match?.delivery;

      return (
        delivery &&
        listing.status === 'MATCHED' &&
        ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(delivery.status)
      );
    });

    if (activeListing) {
      const delivery = activeListing.match.delivery;
      const deliveryId = delivery.id;

      setActiveDeliveryId(deliveryId);
      activeDeliveryIdRef.current = deliveryId;
      setDeliveryStatus(delivery.status);

      if (socketRef.current?.connected) {
        socketRef.current.emit('join_delivery', deliveryId);
      }
    }
  }, [listings]);

  useEffect(() => {
    if (!activeDeliveryId || !socketRef.current) return;

    socketRef.current.emit('join_delivery', activeDeliveryId);
  }, [activeDeliveryId]);

  const activeListing = listings.find((listing) => {
    const delivery = listing.match?.delivery;

    return (
      delivery &&
      listing.status === 'MATCHED' &&
      ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(delivery.status)
    );
  });

  const currentStatus =
    deliveryStatus || activeListing?.match?.delivery?.status;

  const showMap = currentStatus === 'ASSIGNED';

  const matchedCount = listings.filter(
    (listing) => listing.status === 'MATCHED'
  ).length;

  const pendingCount = listings.filter(
    (listing) => listing.status === 'LISTED'
  ).length;

  const completedCount = listings.filter(
    (listing) => listing.match?.delivery?.status === 'DELIVERED'
  ).length;

  const statusStyles = {
    LISTED: 'bg-amber-50 text-amber-700 border-amber-200',
    MATCHED: 'bg-blue-50 text-blue-700 border-blue-200',
    EXPIRED: 'bg-red-50 text-red-700 border-red-200',
  };

  const statusLabels = {
    LISTED: 'Awaiting NGO',
    MATCHED: 'Matched',
    EXPIRED: 'Expired',
  };

  const handleLogout = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    logout();
    navigate('/');
  };

  const formatDate = (date) => {
    if (!date) return 'Date unavailable';

    return new Date(date).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-[#f5f7f4] text-slate-800 lg:flex">

      {/* SIDEBAR */}
      <aside className="hidden lg:flex w-[260px] shrink-0 bg-[#153c30] text-white flex-col min-h-screen sticky top-0 h-screen">

        <div className="px-6 py-7 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 shrink-0 rounded-xl bg-[#e5f1e8] text-[#153c30] flex items-center justify-center font-black text-lg">
              FB
            </div>

            <div>
              <h1 className="text-2xl font-black tracking-tight text-white">
                FoodBridge
              </h1>
              <p className="text-xs text-green-200">
                Food sharing platform
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 py-7">
          <p className="text-[10px] uppercase tracking-[2px] text-green-300 font-bold px-3 mb-4">
            Workspace
          </p>

          <div className="space-y-2">
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/10 text-white font-semibold">
              <span>▦</span>
              Dashboard
            </div>

            <button
              onClick={() => navigate('/donor/create-listing')}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-green-100 hover:bg-white/10 transition text-left"
            >
              <span>＋</span>
              Create donation
            </button>

            <button
              onClick={() =>
                document.getElementById('donations')?.scrollIntoView({
                  behavior: 'smooth',
                })
              }
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-green-100 hover:bg-white/10 transition text-left"
            >
              <span>▤</span>
              My donations
            </button>
          </div>
        </div>

        <div className="mt-auto p-5">
          <div className="rounded-2xl bg-white/10 p-4 mb-4">
            <div className="text-sm font-bold">
              Every meal matters.
            </div>
            <p className="text-xs text-green-200 mt-2 leading-5">
              Your surplus food can make a meaningful difference to someone's day.
            </p>
          </div>

          <button
            onClick={() => navigate('/donor/profile')}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-green-100 hover:bg-white/10 transition"
          >
            <span>◉</span>
            My profile
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-200 hover:bg-red-500/10 transition"
          >
            <span>↪</span>
            Sign out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0">

        <header className="bg-white border-b border-slate-200 px-5 sm:px-8 lg:px-10 py-4 flex items-center justify-between sticky top-0 z-20">

          <div className="flex items-center gap-3">
            <div className="lg:hidden w-10 h-10 rounded-xl bg-[#153c30] text-white flex items-center justify-center font-black text-sm">
              FB
            </div>

            <div>
              <p className="text-xs text-slate-400 font-medium">
                DONOR WORKSPACE
              </p>
              <h2 className="font-bold text-slate-800">
                Dashboard
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-bold">
                {user?.name || 'Donor'}
              </p>
              <p className="text-xs text-slate-400">
                Food donor
              </p>
            </div>

            <button
              onClick={() => navigate('/donor/profile')}
              className="w-10 h-10 rounded-full bg-[#e6f1e9] text-[#245c43] font-black flex items-center justify-center"
              title="Profile"
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'D'}
            </button>

            <button
              onClick={handleLogout}
              className="hidden sm:block text-sm font-semibold text-slate-500 hover:text-red-600"
            >
              Logout
            </button>
          </div>
        </header>

        <div className="max-w-[1500px] mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-10">

          <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-9">

            <div>
              <p className="text-sm text-[#39845c] font-bold mb-2">
                GOOD TO SEE YOU AGAIN
              </p>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                Welcome, {user?.name?.split(' ')[0] || 'Donor'}!
              </h1>

              <p className="text-slate-500 mt-3 max-w-xl text-sm sm:text-base">
                Manage your food donations, follow collection progress and help good food reach people who need it.
              </p>
            </div>

            <button
              onClick={() => navigate('/donor/create-listing')}
              className="inline-flex items-center justify-center gap-3 bg-[#236443] hover:bg-[#194e33] text-white px-6 py-4 rounded-xl font-bold shadow-lg shadow-green-900/10 transition hover:-translate-y-0.5"
            >
              <span className="text-xl">＋</span>
              Create a donation
            </button>
          </section>

          {/* STATISTICS */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-9">

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-slate-500 font-medium">
                    Total donations
                  </p>
                  <h3 className="text-3xl font-black mt-3 text-slate-900">
                    {listings.length}
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center text-2xl">
                  ♧
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-4">
                All your submitted donations
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-slate-500 font-medium">
                    Successfully matched
                  </p>
                  <h3 className="text-3xl font-black mt-3 text-blue-700">
                    {matchedCount}
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center text-2xl">
                  ⇄
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-4">
                Donations matched with NGOs
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-slate-500 font-medium">
                    Awaiting a match
                  </p>
                  <h3 className="text-3xl font-black mt-3 text-amber-600">
                    {pendingCount}
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-2xl">
                  ◷
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-4">
                Donations waiting for NGOs
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-slate-500 font-medium">
                    Completed deliveries
                  </p>
                  <h3 className="text-3xl font-black mt-3 text-emerald-700">
                    {completedCount}
                  </h3>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-2xl">
                  ✓
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-4">
                Food delivered successfully
              </p>
            </div>

          </section>

          {/* ACTIVE DELIVERY */}
          {currentStatus && (
            <section className="mb-9">

              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs text-[#39845c] font-bold uppercase tracking-wider">
                    DELIVERY ACTIVITY
                  </p>
                  <h2 className="text-xl font-black text-slate-900 mt-1">
                    Your active donation
                  </h2>
                </div>

                <span className="flex items-center gap-2 text-xs font-bold text-green-700 bg-green-50 border border-green-100 px-3 py-2 rounded-full">
                  <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  ACTIVE
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

                {showMap && (
                  <div>
                    <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-900">
                          Your pickup is being arranged
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">
                          The delivery agent is heading to your location to collect the food.
                        </p>
                      </div>

                      <span className="w-fit text-xs font-bold bg-green-50 text-green-700 border border-green-100 px-3 py-2 rounded-lg">
                        AGENT ASSIGNED
                      </span>
                    </div>

                    <div className="px-5 sm:px-7 pb-6">
                      <div className="rounded-xl overflow-hidden border border-slate-200">
                        <LiveMap
                          agentLat={agentLocation?.lat}
                          agentLng={agentLocation?.lng}
                          destinationLat={donorLocation?.lat}
                          destinationLng={donorLocation?.lng}
                          destinationName="Your pickup location"
                          destination="DONOR"
                        />
                      </div>

                      {!agentLocation && (
                        <div className="mt-4 flex items-center gap-3 bg-amber-50 border border-amber-100 p-4 rounded-xl">
                          <span className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-pulse" />
                          <div>
                            <p className="text-sm font-bold text-amber-800">
                              Waiting for agent GPS
                            </p>
                            <p className="text-xs text-amber-700 mt-1">
                              The map will update when the agent shares their location.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {currentStatus === 'PICKED_UP' && (
                  <div className="p-6 sm:p-8">
                    <div className="flex gap-4 items-start">
                      <div className="w-12 h-12 shrink-0 rounded-xl bg-green-100 text-green-700 flex items-center justify-center text-2xl">
                        ✓
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-slate-900">
                          Food collected successfully!
                        </h3>
                        <p className="text-sm text-slate-500 mt-2 leading-6">
                          The delivery agent has collected your donation and is preparing to deliver it to the NGO.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 bg-slate-50 rounded-xl p-4">
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Current delivery status
                      </p>
                      <p className="font-bold text-green-700 mt-2">
                        PICKED UP
                      </p>
                    </div>
                  </div>
                )}

                {currentStatus === 'IN_TRANSIT' && (
                  <div className="p-6 sm:p-8">
                    <div className="flex gap-4 items-start">
                      <div className="w-12 h-12 shrink-0 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-2xl">
                        ⇢
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-slate-900">
                          Your donation is on its way!
                        </h3>
                        <p className="text-sm text-slate-500 mt-2 leading-6">
                          The agent is transporting your food donation to the NGO. Thank you for making this possible.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 bg-blue-50 rounded-xl p-4">
                      <p className="text-xs font-semibold text-blue-500 uppercase tracking-wider">
                        Current delivery status
                      </p>
                      <p className="font-bold text-blue-700 mt-2">
                        IN TRANSIT
                      </p>
                    </div>
                  </div>
                )}

              </div>
            </section>
          )}

          {/* DONATION HISTORY */}
          <section id="donations" className="scroll-mt-24">

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <p className="text-xs text-[#39845c] font-bold uppercase tracking-wider">
                  YOUR CONTRIBUTION
                </p>
                <h2 className="text-2xl font-black text-slate-900 mt-1">
                  Recent donations
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Keep track of the food you have shared.
                </p>
              </div>

              <span className="text-sm text-slate-400 font-medium">
                {listings.length} total records
              </span>
            </div>

            {listings.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-green-50 flex items-center justify-center text-3xl">
                  ♧
                </div>
                <h3 className="text-lg font-bold text-slate-800 mt-5">
                  No donations yet
                </h3>
                <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto">
                  Your donation journey starts with one meal. Share surplus food with an NGO today.
                </p>
                <button
                  onClick={() => navigate('/donor/create-listing')}
                  className="mt-6 bg-[#236443] text-white px-5 py-3 rounded-xl font-bold hover:bg-[#194e33] transition"
                >
                  Create your first donation
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">

                <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr] gap-4 px-6 py-4 bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-bold text-slate-400">
                  <span>Food details</span>
                  <span>Quantity</span>
                  <span>Date submitted</span>
                  <span>Status</span>
                </div>

                <div className="divide-y divide-slate-100">
                  {listings.map((listing) => (
                    <div
                      key={listing.id}
                      className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_1fr] gap-3 md:gap-4 px-5 sm:px-6 py-5 hover:bg-slate-50/70 transition"
                    >

                      <div className="min-w-0">
                        <p className="font-bold text-slate-800">
                          {listing.foodTypes?.join(', ') || 'Food donation'}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          {listing.vehicleNeeded || 'Transport not specified'}
                        </p>
                      </div>

                      <div className="flex items-center md:block">
                        <span className="md:hidden text-xs text-slate-400 w-24">
                          Quantity
                        </span>
                        <p className="text-sm font-semibold text-slate-700">
                          {listing.quantityKg} kg
                        </p>
                      </div>

                      <div className="flex items-center md:block">
                        <span className="md:hidden text-xs text-slate-400 w-24">
                          Submitted
                        </span>
                        <p className="text-sm text-slate-600">
                          {formatDate(listing.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center md:block">
                        <span className="md:hidden text-xs text-slate-400 w-24">
                          Status
                        </span>
                        <span
                          className={`inline-flex items-center text-[11px] font-bold px-3 py-1.5 rounded-lg border ${
                            statusStyles[listing.status] ||
                            'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {statusLabels[listing.status] || listing.status}
                        </span>
                      </div>

                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <footer className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-2 text-xs text-slate-400">
            <p>FoodBridge · Connecting surplus food with those in need.</p>
            <p>Every donation makes a difference.</p>
          </footer>

        </div>
      </main>
    </div>
  );
}
