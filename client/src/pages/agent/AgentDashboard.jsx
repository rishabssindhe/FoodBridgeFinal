
import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import { io } from 'socket.io-client';

export default function AgentDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [deliveries, setDeliveries] = useState([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [proofFiles, setProofFiles] = useState({});
  const [uploadingProofId, setUploadingProofId] = useState(null);

  const socketRef = useRef(null);
  const locationWatchRef = useRef(null);
  const activeDeliveryRef = useRef(null);

  // Fetch deliveries
  const fetchDeliveries = async () => {
    try {
      const res = await api.get('/deliveries/my-deliveries');
      setDeliveries(res.data);
      return res.data;
    } catch (err) {
      console.error('Failed to fetch deliveries:', err);
      throw err;
    }
  };

  // Fetch agent profile
  const fetchProfile = () => {
    api.get('/deliveries/profile')
      .then((res) => setIsAvailable(res.data.isAvailable))
      .catch((err) => console.error('Failed to fetch profile:', err));
  };

  // Navigate to donor pickup location
  const navigateToDonor = (delivery) => {
    const donor = delivery.match?.listing?.donor?.user;
    const lat = donor?.locationLat;
    const lng = donor?.locationLng;

    if (
      lat === null || lat === undefined || lat === '' ||
      lng === null || lng === undefined || lng === ''
    ) {
      alert('Donor location is not available. Please ask the donor to update their location.');
      return;
    }

    const latitude = Number(lat);
    const longitude = Number(lng);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180
    ) {
      alert('Donor location coordinates are invalid.');
      return;
    }

    const mapsUrl =
      `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`;

    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };

  // Socket connection
  useEffect(() => {
    console.log('Connecting Agent socket...');

    socketRef.current = io(
  process.env.REACT_APP_SOCKET_URL ||
  'http://localhost:5000'
);

    socketRef.current.on('connect', () => {
      console.log('Agent connected:', socketRef.current.id);

      if (activeDeliveryRef.current) {
        socketRef.current.emit('join_delivery', activeDeliveryRef.current);
      }
    });

    socketRef.current.on('disconnect', (reason) => {
      console.log('Agent disconnected:', reason);
    });

    socketRef.current.on('connect_error', (error) => {
      console.error('Socket error:', error);
    });

    return () => {
      if (locationWatchRef.current !== null) {
        navigator.geolocation.clearWatch(locationWatchRef.current);
        locationWatchRef.current = null;
      }

      activeDeliveryRef.current = null;

      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  // Initial data
  useEffect(() => {
    fetchDeliveries();
    fetchProfile();
  }, []);

  // Availability
  const toggleAvailability = async () => {
    try {
      await api.patch('/deliveries/availability', {
        isAvailable: !isAvailable,
      });

      setIsAvailable(!isAvailable);
    } catch (err) {
      console.error(err);
      alert('Failed to update availability');
    }
  };

  // Start GPS broadcasting
  const startBroadcasting = (deliveryId) => {
    console.log('Starting GPS for:', deliveryId);

    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }

    if (!socketRef.current) {
      console.error('Socket unavailable');
      return;
    }

    if (activeDeliveryRef.current === deliveryId) {
      return;
    }

    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current);
      locationWatchRef.current = null;
    }

    activeDeliveryRef.current = deliveryId;

    const socket = socketRef.current;
    socket.emit('join_delivery', deliveryId);

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        if (!socket.connected) {
          console.error('Socket disconnected');
          return;
        }

        socket.emit('agent_location', {
          deliveryId,
          lat,
          lng,
        });
      },
      (error) => {
        console.error('GPS ERROR:', error.code, error.message);

        if (error.code === 1) {
          alert('Please allow location access for live delivery tracking.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }
    );

    locationWatchRef.current = watchId;
  };

  // Stop GPS
  const stopBroadcasting = () => {
    if (locationWatchRef.current !== null) {
      navigator.geolocation.clearWatch(locationWatchRef.current);
      locationWatchRef.current = null;
    }

    activeDeliveryRef.current = null;
  };

  // Update delivery status
  const updateStatus = async (deliveryId, status) => {
    try {
      await api.patch(`/deliveries/${deliveryId}/status`, {
        status,
      });

      if (socketRef.current) {
        socketRef.current.emit('delivery_status_update', {
          deliveryId,
          status,
        });
      }

      if (
        status === 'ASSIGNED' ||
        status === 'PICKED_UP' ||
        status === 'IN_TRANSIT'
      ) {
        startBroadcasting(deliveryId);
      }

      if (status === 'DELIVERED') {
        stopBroadcasting();
      }

      await fetchDeliveries();
    } catch (err) {
      console.error('Failed to update status:', err);
      alert('Failed to update status');
    }
  };

  // Upload proof of delivery
  const uploadProof = async (deliveryId) => {
    const file = proofFiles[deliveryId];

    if (!file) {
      alert('Please select a delivery photo first.');
      return;
    }

    if (!file.type || !file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('The image must be 5 MB or smaller.');
      return;
    }

    const formData = new FormData();
    formData.append('proof', file);

    try {
      setUploadingProofId(deliveryId);

      const response = await api.post(
        `/deliveries/${deliveryId}/proof`,
        formData
      );

      console.log('Proof uploaded:', response.data);

      if (socketRef.current?.connected) {
        socketRef.current.emit('delivery_status_update', {
          deliveryId,
          status: 'DELIVERED',
        });
      }

      setProofFiles((previous) => {
        const next = { ...previous };
        delete next[deliveryId];
        return next;
      });

      try {
        await fetchDeliveries();
      } catch (refreshError) {
        console.error('Delivery completed, but refreshing failed:', refreshError);
      }

      stopBroadcasting();
      alert('Proof uploaded. Delivery marked as delivered.');
    } catch (err) {
      console.error('Proof upload failed:', err);
      alert(
        err.response?.data?.message ||
        'Failed to upload proof of delivery.'
      );
    } finally {
      setUploadingProofId(null);
    }
  };

  // Automatically start tracking active delivery
  useEffect(() => {
    const activeDelivery = deliveries.find((delivery) =>
      ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(delivery.status)
    );

    if (activeDelivery) {
      startBroadcasting(activeDelivery.id);
    } else if (activeDeliveryRef.current) {
      stopBroadcasting();
    }
  }, [deliveries]);

  // Statistics
  const completed = deliveries.filter(
    (d) => d.status === 'DELIVERED'
  ).length;

  const active = deliveries.filter(
    (d) =>
      ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)
  ).length;

  const pendingPickup = deliveries.filter(
    (d) => d.status === 'ASSIGNED'
  ).length;

  const statusSteps = [
    'ASSIGNED',
    'PICKED_UP',
    'IN_TRANSIT',
    'DELIVERED',
  ];

  const getStatusStyle = (status) => {
    if (status === 'ASSIGNED') {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }

    if (status === 'PICKED_UP') {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }

    if (status === 'IN_TRANSIT') {
      return 'bg-orange-50 text-orange-700 border-orange-200';
    }

    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  // UI
  return (
    <div className="min-h-screen bg-[#f5f7f2] text-slate-800">

      {/* HEADER */}
      <header className="sticky top-0 z-30 border-b border-emerald-950/10 bg-[#123d32] text-white shadow-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 sm:px-8 lg:px-10">

          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-black text-[#176b50]">
              FB
            </div>

            <div>
              <div className="text-lg font-extrabold tracking-tight">
                FoodBridge
              </div>
              <div className="text-[11px] font-medium tracking-[0.16em] text-emerald-100/70">
                DELIVERY PARTNER
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-6">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">
                {user?.name || 'Delivery Agent'}
              </p>
              <p className="text-xs text-emerald-100/70">
                Agent account
              </p>
            </div>

            <button
              onClick={() => navigate('/agent/profile')}
              className="rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Profile
            </button>

            <button
              onClick={() => {
                stopBroadcasting();
                logout();
                navigate('/');
              }}
              className="rounded-lg px-2 py-2 text-sm font-semibold text-emerald-100 transition hover:text-white"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-10">

        {/* WELCOME AND AVAILABILITY */}
        <section className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              Delivery operations
            </p>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Welcome back, {user?.name?.split(' ')[0] || 'Agent'}
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Manage your assigned food pickups, keep your location updated,
              and complete deliveries for your NGO partners.
            </p>
          </div>

          <div className="flex w-full items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:w-auto lg:min-w-[340px]">
            <div className="flex items-center gap-3">
              <span
                className={`relative flex h-3 w-3 rounded-full ${
                  isAvailable ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                {isAvailable && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                )}
              </span>

              <div>
                <p className="text-sm font-bold text-slate-800">
                  You are {isAvailable ? 'online' : 'offline'}
                </p>

                <p className="mt-0.5 text-xs text-slate-500">
                  {isAvailable
                    ? 'Available to receive delivery jobs'
                    : 'New jobs are currently paused'}
                </p>
              </div>
            </div>

            <button
              onClick={toggleAvailability}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                isAvailable
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
              }`}
            >
              {isAvailable ? 'Go offline' : 'Go online'}
            </button>
          </div>
        </section>

        {/* STATISTICS */}
        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <div className="rounded-2xl bg-[#164c3d] p-5 text-white shadow-sm">
            <p className="text-sm font-semibold text-emerald-100">
              Total assignments
            </p>

            <p className="mt-4 text-4xl font-extrabold tracking-tight">
              {deliveries.length}
            </p>

            <p className="mt-1 text-xs text-emerald-100/75">
              Deliveries assigned to you
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              Active deliveries
            </p>

            <p className="mt-4 text-4xl font-extrabold tracking-tight text-sky-700">
              {active}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Currently in progress
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              Awaiting pickup
            </p>

            <p className="mt-4 text-4xl font-extrabold tracking-tight text-amber-600">
              {pendingPickup}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Ready for collection
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">
              Completed
            </p>

            <p className="mt-4 text-4xl font-extrabold tracking-tight text-emerald-700">
              {completed}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Successfully delivered
            </p>
          </div>
        </section>

        {/* DELIVERIES HEADING */}
        <section className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              My deliveries
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Track each assignment and update its progress.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              fetchDeliveries().catch(() =>
                alert('Could not refresh deliveries.')
              )
            }
            className="self-start rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 sm:self-auto"
          >
            ↻ Refresh deliveries
          </button>
        </section>

        {/* EMPTY STATE */}
        {deliveries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">
              🚴
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-800">
              No deliveries assigned yet
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {isAvailable
                ? 'You are online and ready. New delivery assignments will appear here when they are matched.'
                : 'You are currently offline. Go online to start receiving delivery assignments.'}
            </p>

            {!isAvailable && (
              <button
                onClick={toggleAvailability}
                className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800"
              >
                Go online
              </button>
            )}
          </div>
        ) : (

          /* DELIVERY CARDS */
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {deliveries.map((delivery) => {
              const donor = delivery.match?.listing?.donor?.user;
              const ngo = delivery.match?.ngo?.user;

              const hasDonorLocation =
                donor?.locationLat !== null &&
                donor?.locationLat !== undefined &&
                donor?.locationLat !== '' &&
                donor?.locationLng !== null &&
                donor?.locationLng !== undefined &&
                donor?.locationLng !== '';

              const currentIndex = statusSteps.indexOf(delivery.status);

              const isLive = [
                'ASSIGNED',
                'PICKED_UP',
                'IN_TRANSIT',
              ].includes(delivery.status);

              return (
                <article
                  key={delivery.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >

                  {/* CARD HEADER */}
                  <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-start sm:px-6">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
                        Delivery assignment
                      </p>

                      <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
                        {delivery.match?.listing?.foodTypes?.join(', ') ||
                          'Food donation'}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {delivery.match?.listing?.quantityKg} kg
                        <span className="px-1.5 text-slate-300">•</span>
                        {delivery.match?.listing?.vehicleNeeded ||
                          'Vehicle not specified'}
                      </p>
                    </div>

                    <span
                      className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-[11px] font-extrabold tracking-wide ${getStatusStyle(
                        delivery.status
                      )}`}
                    >
                      <span className="mr-2 h-1.5 w-1.5 rounded-full bg-current" />
                      {delivery.status?.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="px-5 py-5 sm:px-6">

                    {/* DONOR AND NGO */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                          Pickup from
                        </p>

                        <p className="mt-1.5 font-bold text-slate-800">
                          {donor?.name || 'Donor details unavailable'}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Food donor
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                          Deliver to
                        </p>

                        <p className="mt-1.5 font-bold text-slate-800">
                          {ngo?.name || 'NGO details unavailable'}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Receiving NGO
                        </p>
                      </div>
                    </div>

                    {/* LIVE GPS */}
                    {isLive && (
                      <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/80 p-4">
                        <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                        </span>

                        <div>
                          <p className="text-sm font-bold text-emerald-900">
                            Live location sharing is active
                          </p>

                          <p className="mt-1 text-xs leading-5 text-emerald-800">
                            {delivery.status === 'ASSIGNED'
                              ? 'Your location is shared while you travel to the donor pickup point.'
                              : 'Your location is shared with the donor and NGO while you complete the delivery.'}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* DELIVERY PROGRESS */}
                    <div className="mt-5">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-600">
                          Delivery progress
                        </p>

                        <p className="text-[11px] font-semibold text-slate-400">
                          {Math.max(currentIndex + 1, 0)} of 4 stages
                        </p>
                      </div>

                      <div className="flex gap-1.5">
                        {statusSteps.map((status, index) => (
                          <div
                            key={status}
                            className={`h-1.5 flex-1 rounded-full ${
                              index <= currentIndex
                                ? 'bg-emerald-600'
                                : 'bg-slate-100'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="mt-2 flex justify-between text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        <span>Assigned</span>
                        <span>Picked up</span>
                        <span>In transit</span>
                        <span>Delivered</span>
                      </div>
                    </div>

                    {/* ACTIONS */}
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <div className="flex flex-wrap gap-2.5">

                        {/* ASSIGNED */}
                        {delivery.status === 'ASSIGNED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => navigateToDonor(delivery)}
                              disabled={!hasDonorLocation}
                              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                            >
                              {hasDonorLocation
                                ? '↗ Navigate to donor'
                                : 'Donor location unavailable'}
                            </button>

                            <button
                              onClick={() =>
                                updateStatus(delivery.id, 'PICKED_UP')
                              }
                              className="rounded-xl bg-[#176b50] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#12543e]"
                            >
                              Confirm pickup
                            </button>
                          </>
                        )}

                        {/* PICKED UP */}
                        {delivery.status === 'PICKED_UP' && (
                          <button
                            onClick={() =>
                              updateStatus(delivery.id, 'IN_TRANSIT')
                            }
                            className="rounded-xl bg-[#176b50] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#12543e]"
                          >
                            Start delivery to NGO
                          </button>
                        )}

                        {/* IN TRANSIT */}
                        {delivery.status === 'IN_TRANSIT' && (
                          <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                            <div className="flex items-start gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-lg">
                                📸
                              </div>

                              <div>
                                <p className="font-bold text-emerald-950">
                                  Proof of delivery
                                </p>

                                <p className="mt-1 text-xs leading-5 text-emerald-800">
                                  Upload a photo after handing over the food.
                                  The delivery is marked complete once the
                                  upload succeeds.
                                </p>
                              </div>
                            </div>

                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              capture="environment"
                              onChange={(event) => {
                                const file = event.target.files?.[0];

                                if (file) {
                                  setProofFiles((previous) => ({
                                    ...previous,
                                    [delivery.id]: file,
                                  }));
                                }
                              }}
                              className="mt-4 block w-full rounded-lg border border-emerald-100 bg-white p-2 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-emerald-800"
                            />

                            {proofFiles[delivery.id] && (
                              <p className="mt-2 truncate text-xs font-medium text-slate-600">
                                Selected: {proofFiles[delivery.id].name}
                              </p>
                            )}

                            <button
                              type="button"
                              onClick={() => uploadProof(delivery.id)}
                              disabled={
                                !proofFiles[delivery.id] ||
                                uploadingProofId === delivery.id
                              }
                              className="mt-3 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {uploadingProofId === delivery.id
                                ? 'Uploading proof…'
                                : 'Upload proof & complete delivery'}
                            </button>

                            <p className="mt-2 text-[11px] text-emerald-800/70">
                              Image only · Maximum file size 5 MB
                            </p>
                          </div>
                        )}

                        {/* DELIVERED */}
                        {delivery.status === 'DELIVERED' && (
                          <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">
                                ✓
                              </span>

                              Delivery successfully completed
                            </div>

                            {delivery.proofPhotoUrl && (
                              <a
                                href={delivery.proofPhotoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-3 inline-flex text-sm font-semibold text-emerald-700 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-900"
                              >
                                View uploaded proof photo ↗
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* FOOTER */}
        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
          FoodBridge <span className="px-1">•</span>
          Connecting surplus food with communities that need it
        </footer>
      </main>
    </div>
  );
}
