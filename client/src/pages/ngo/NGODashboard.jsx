import {

  useEffect,

  useState,

  useRef,

} from 'react';



import {

  useAuth,

} from '../../context/AuthContext';



import {

  useNavigate,

} from 'react-router-dom';



import api from '../../utils/api';



import {

  io,

} from 'socket.io-client';



import LiveMap from '../../components/LiveMap';





export default function NGODashboard() {



  const {

    user,

    logout,

  } = useAuth();

  // NGOReceiver profile ID: must match bestNGO.id on the backend.
  const ngoProfileId =
    user?.ngo?.id ||
    user?.ngoId ||
    user?.ngoReceiver?.id ||
    user?.nGOReceiver?.id;



  const navigate =

    useNavigate();





  // ==========================================

  // STATE

  // ==========================================



  const [

    matches,

    setMatches,

  ] = useState([]);

  // Real-time NGO notifications
  const [notifications, setNotifications] = useState([]);
  useEffect(() => {
  console.log('📋 Notifications state changed:', notifications);
}, [notifications]);





  const [

    agentLocation,

    setAgentLocation,

  ] = useState(null);





  const [

    activeDeliveryId,

    setActiveDeliveryId,

  ] = useState(null);





  const [

    deliveryStatus,

    setDeliveryStatus,

  ] = useState(null);





  const [

    ngoLocation,

    setNgoLocation,

  ] = useState(null);





  // ==========================================

  // SOCKET REFS

  // ==========================================



  const socketRef =

    useRef(null);



  const activeDeliveryIdRef =

    useRef(null);





  // ==========================================

  // KEEP ACTIVE DELIVERY REF UPDATED

  // ==========================================



  useEffect(() => {



    activeDeliveryIdRef.current =

      activeDeliveryId;



  }, [

    activeDeliveryId,

  ]);





  // ==========================================

  // FETCH MATCHES

  // ==========================================



  const fetchMatches =

    async () => {



      try {



        const res =

          await api.get(

            '/matches/my-matches'

          );



        console.log(

          '🏢 NGO matches:',

          res.data

        );



        setMatches(

          res.data

        );



      } catch (err) {



        console.error(

          '❌ NGO matches error:',

          err

        );



      }



    };





  // ==========================================

  // NGO LOCATION

  // ==========================================



  useEffect(() => {



    if (!navigator.geolocation) {



      console.error(

        '❌ Geolocation is not supported by this browser.'

      );



      return;

    }



    console.log(

      '🏢 Starting NGO location tracking...'

    );





    const watchId =

      navigator.geolocation.watchPosition(



        (position) => {



          const lat =

            position.coords.latitude;



          const lng =

            position.coords.longitude;





          console.log(

            '🏢 NGO LOCATION:',

            lat,

            lng

          );





          setNgoLocation({

            lat,

            lng,

          });



        },





        (error) => {



          console.error(

            '❌ NGO location error:',

            error.code,

            error.message

          );





          if (error.code === 1) {



            console.error(

              '⚠️ Location permission denied. Please allow location access for localhost.'

            );



          }



          if (error.code === 2) {



            console.error(

              '⚠️ NGO location is unavailable.'

            );



          }



          if (error.code === 3) {



            console.error(

              '⚠️ NGO location request timed out.'

            );



          }



        },





        {

          enableHighAccuracy: true,



          maximumAge: 10000,



          timeout: 20000,

        }



      );





    return () => {



      navigator.geolocation.clearWatch(

        watchId

      );



    };



  }, []);





  // ==========================================

  // SOCKET CONNECTION

  // ==========================================



  useEffect(() => {



    console.log(

      '🔌 Connecting NGO to Socket.IO...'

    );





    socketRef.current =

      io(
  process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000'
);





    // ========================================

    // SOCKET CONNECTED

    // ========================================



    socketRef.current.on(
      'connect',
      () => {
        console.log(
          '🏢 NGO connected:',
          socketRef.current.id
        );
      }
    );

   socketRef.current.on('new_match', (notification) => {
  console.log('🔔 NEW NGO MATCH RECEIVED:', notification);

  setNotifications((previous) => {
    const updated = [
      {
        ...notification,
        receivedAt: new Date().toISOString(),
      },
      ...previous.filter(
        (item) => item.matchId !== notification.matchId
      ),
    ];

    console.log('📋 Updated notifications:', updated);
    return updated;
  });

  fetchMatches();
});




    // ========================================

    // RIDER LOCATION

    // ========================================



    socketRef.current.on(

      'location_update',



      ({

        deliveryId,

        lat,

        lng,

      }) => {



        console.log(

          '📍 NGO RIDER LOCATION:',

          deliveryId,

          lat,

          lng

        );





        // Ignore location from another delivery



        if (

          activeDeliveryIdRef.current &&

          deliveryId &&

          String(deliveryId) !==

            String(

              activeDeliveryIdRef.current

            )

        ) {



          console.log(

            '⚠️ Ignoring location from another delivery'

          );



          return;



        }





        const latitude =

          Number(lat);



        const longitude =

          Number(lng);





        if (

          !Number.isFinite(latitude) ||

          !Number.isFinite(longitude)

        ) {



          console.error(

            '❌ Invalid rider coordinates:',

            lat,

            lng

          );



          return;



        }





        setAgentLocation({

          lat: latitude,

          lng: longitude,

        });



      }

    );





    // ========================================

    // DELIVERY STATUS UPDATE

    // ========================================



    socketRef.current.on(

      'delivery_status_update',



      ({

        deliveryId,

        status,

      }) => {



        console.log(

          '🏢 NGO DELIVERY STATUS:',

          deliveryId,

          status

        );





        // Ignore another delivery



        if (

          activeDeliveryIdRef.current &&

          deliveryId &&

          String(deliveryId) !==

            String(

              activeDeliveryIdRef.current

            )

        ) {



          console.log(

            '⚠️ Ignoring status from another delivery'

          );



          return;



        }





        // Update status immediately



        setDeliveryStatus(

          status

        );





        // Refresh match data



        fetchMatches();





        // ====================================

        // ASSIGNED

        // ====================================



        if (

          status === 'ASSIGNED'

        ) {



          console.log(

            'Rider assigned - waiting for pickup'

          );



        }





        // ====================================

        // PICKED UP

        // ====================================



        if (

          status === 'PICKED_UP'

        ) {



          console.log(

            '📦 Food picked up - rider heading to NGO'

          );



        }





        // ====================================

        // IN TRANSIT

        // ====================================



        if (

          status === 'IN_TRANSIT'

        ) {



          console.log(

            'Rider is in transit to NGO'

          );



        }





        // ====================================

        // DELIVERED

        // ====================================



        if (

          status === 'DELIVERED'

        ) {



          console.log(

            '✅ Delivery completed'

          );





          setAgentLocation(

            null

          );





          setDeliveryStatus(

            null

          );





          setActiveDeliveryId(

            null

          );



        }



      }

    );





    // ========================================

    // SOCKET DISCONNECT

    // ========================================



    socketRef.current.on(

      'disconnect',



      (reason) => {



        console.log(

          '🔌 NGO socket disconnected:',

          reason

        );



      }

    );





    // ========================================

    // CLEANUP

    // ========================================



    return () => {



      console.log(

        '🔌 Disconnecting NGO socket...'

      );





      if (

        socketRef.current

      ) {



        socketRef.current.off('new_match');
        socketRef.current.off('connect');
        socketRef.current.disconnect();



        socketRef.current =

          null;



      }



    };



  }, []);





  // Join/rejoin the NGO notification room when the profile ID is available.
  useEffect(() => {
    const socket = socketRef.current;

    if (!socket || !ngoProfileId) {
      if (!ngoProfileId) {
        console.warn('⚠️ NGO profile ID not available yet; notification room not joined.');
      }
      return;
    }

    const joinNGORoom = () => {
      socket.emit('join_ngo', { ngoId: String(ngoProfileId) }, (response) => {
        if (response?.ok) {
          console.log('🔔 Joined NGO notification room:', response.room);
        } else {
          console.error('❌ Failed to join NGO notification room:', response);
        }
      });
    };

    if (socket.connected) joinNGORoom();
    socket.on('connect', joinNGORoom);

    return () => {
      socket.off('connect', joinNGORoom);
    };
  }, [ngoProfileId]);


  // ==========================================

  // INITIAL FETCH

  // ==========================================



  useEffect(() => {



    fetchMatches();



  }, []);





  // ==========================================

  // FIND ACTIVE DELIVERY

  // ==========================================



  useEffect(() => {



    const active =

      matches.find(

        (match) => {



          return (



            match.status ===

              'ACCEPTED'



            &&



            match.delivery



            &&



            (

              match.delivery.status ===

                'ASSIGNED'



              ||



              match.delivery.status ===

                'PICKED_UP'



              ||



              match.delivery.status ===

                'IN_TRANSIT'

            )



          );



        }

      );





    // ========================================

    // ACTIVE DELIVERY FOUND

    // ========================================



    if (active) {



      const deliveryId =

        active.delivery.id;





      console.log(

        '🏢 Active NGO delivery:',

        deliveryId

      );





      setActiveDeliveryId(

        deliveryId

      );





      setDeliveryStatus(

        active.delivery.status

      );



    }



    // ========================================

    // NO ACTIVE DELIVERY

    // ========================================



    else {



      setActiveDeliveryId(

        null

      );



      setDeliveryStatus(

        null

      );



      setAgentLocation(

        null

      );



    }



  }, [

    matches,

  ]);





  // ==========================================

  // JOIN DELIVERY ROOM

  // ==========================================



  useEffect(() => {



    if (

      !activeDeliveryId

    ) {



      return;



    }





    if (

      !socketRef.current

    ) {



      console.log(

        '⚠️ Socket not ready yet'

      );



      return;



    }





    console.log(

      '🏢 NGO joining delivery room:',

      activeDeliveryId

    );





    socketRef.current.emit(

      'join_delivery',

      activeDeliveryId

    );





  }, [

    activeDeliveryId,

  ]);





  // ==========================================

  // ACTIVE MATCH

  // ==========================================



  const activeMatch =

    matches.find(

      (match) => {



        return (



          match.status ===

            'ACCEPTED'



          &&



          match.delivery



          &&



          (

            match.delivery.status ===

              'ASSIGNED'



            ||



            match.delivery.status ===

              'PICKED_UP'



            ||



            match.delivery.status ===

              'IN_TRANSIT'

          )



        );



      }

    );





  // ==========================================

  // CURRENT STATUS

  // ==========================================



  const currentStatus =

    deliveryStatus ||

    activeMatch?.delivery?.status;





  // ==========================================

  // NGO MAP CONDITION

  //

  // MAP ONLY FOR:

  // PICKED_UP

  // IN_TRANSIT

  // ==========================================



  const showMap =

    currentStatus ===

      'PICKED_UP'



    ||



    currentStatus ===

      'IN_TRANSIT';





  // ==========================================

  // RESPOND TO MATCH

  // ==========================================



  
const respond = async (matchId, status) => {
    try {
        console.log('Sending match response:', {
            matchId,
            status,
        });

        const res = await api.patch(
            `/matches/${matchId}/respond`,
            { status }
        );

        console.log('SERVER RESPONSE:', res.status, res.data);

        alert(res.data.message || 'Response submitted successfully');

        await fetchMatches();

    } catch (err) {
        console.error('MATCH RESPONSE FAILURE:', {
            message: err.message,
            status: err.response?.status,
            data: err.response?.data,
            url: err.config?.url,
            method: err.config?.method,
        });

        alert(
            err.response?.data?.message ||
            err.message ||
            'Failed to respond'
        );
    }
};






  // ==========================================

  // COUNTS

  // ==========================================



  const accepted =

    matches.filter(

      (m) =>

        m.status ===

        'ACCEPTED'

    ).length;





  const pending =

    matches.filter(

      (m) =>

        m.status ===

        'PENDING'

    ).length;





  // ==========================================

  // LOGOUT

  // ==========================================



  const handleLogout =

    () => {



      if (

        socketRef.current

      ) {



        socketRef.current.disconnect();



      }





      logout();



      navigate('/');



    };





  // ==========================================

  // UI
  return (
    <div className="min-h-screen bg-[#f4f7f4] text-slate-800">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153c30] text-lg font-black text-white">
              FB
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#153c30]">FoodBridge</h1>
              <p className="text-[11px] font-medium text-slate-400">NGO partner dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold text-slate-800">{user?.name || 'NGO Partner'}</p>
              <p className="text-xs text-slate-400">NGO account</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/ngo/profile')}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#39845c] hover:text-[#236443]"
            >
              Profile
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl bg-[#153c30] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1e563f]"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* WELCOME */}
        <section className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2 text-xs font-black tracking-[2px] text-[#39845c]">NGO OPERATIONS</p>
            <h2 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              Welcome back, {user?.name || 'Partner'}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Review incoming food donations, respond to match requests and track deliveries to your organisation.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchMatches}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 shadow-sm transition hover:border-[#39845c] hover:text-[#236443]"
          >
            <span className="text-lg">↻</span> Refresh requests
          </button>
        </section>

        {/* STATS */}
        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#153c30] p-6 text-white shadow-sm">
            <p className="text-sm font-semibold text-green-100">Total matches</p>
            <p className="mt-3 text-4xl font-black tabular-nums">{matches.length}</p>
            <p className="mt-2 text-xs text-green-100/80">All donation match requests</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">Accepted</p>
            <p className="mt-3 text-4xl font-black tabular-nums text-[#236443]">{accepted}</p>
            <p className="mt-2 text-xs text-slate-400">Requests accepted by your NGO</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-500">Pending response</p>
            <p className="mt-3 text-4xl font-black tabular-nums text-amber-600">{pending}</p>
            <p className="mt-2 text-xs text-slate-400">Requests awaiting your decision</p>
          </div>
        </section>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 items-start gap-7 xl:grid-cols-[minmax(0,1fr)_370px]">
          <div className="min-w-0 space-y-7">
            {/* DELIVERY STATUS */}
            {currentStatus && (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-xs font-black tracking-[1.5px] text-[#39845c]">CURRENT DELIVERY</p>
                    <h3 className="mt-1 text-lg font-black text-slate-900">Donation delivery progress</h3>
                  </div>
                  <span className={`w-fit rounded-full px-4 py-2 text-xs font-black tracking-wide ${
                    currentStatus === 'DELIVERED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : currentStatus === 'IN_TRANSIT' || currentStatus === 'PICKED_UP'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {currentStatus.replaceAll('_', ' ')}
                  </span>
                </div>

                <div className="p-6">
                  {currentStatus === 'ASSIGNED' && (
                    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-5">
                      <p className="font-black text-amber-800">Your delivery agent has been assigned</p>
                      <p className="mt-1 text-sm leading-6 text-amber-700">
                        The agent is travelling to the donor's pickup location to collect the food.
                      </p>
                    </div>
                  )}
                  {currentStatus === 'PICKED_UP' && (
                    <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                      <p className="font-black text-emerald-800">Food has been collected</p>
                      <p className="mt-1 text-sm leading-6 text-emerald-700">
                        The agent has picked up the donation and is heading towards your NGO.
                      </p>
                    </div>
                  )}
                  {currentStatus === 'IN_TRANSIT' && (
                    <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-5">
                      <p className="font-black text-blue-800">Delivery is on its way</p>
                      <p className="mt-1 text-sm leading-6 text-blue-700">
                        Follow the agent's live location on the map below.
                      </p>
                    </div>
                  )}
                  {showMap && (
                    <div>
                      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div>
                          <h4 className="font-black text-slate-900">Agent live location</h4>
                          <p className="mt-1 text-sm text-slate-500">Live route towards your NGO</p>
                        </div>
                        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                          LIVE TRACKING
                        </span>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-slate-200">
                        <LiveMap
                          agentLat={agentLocation?.lat}
                          agentLng={agentLocation?.lng}
                          destinationLat={ngoLocation?.lat}
                          destinationLng={ngoLocation?.lng}
                          destinationName="Your NGO"
                          destination="NGO"
                        />
                      </div>
                      {!agentLocation && (
                        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
                          Waiting for the delivery agent's location update...
                        </p>
                      )}
                      {!ngoLocation && (
                        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                          NGO location unavailable. Please allow location access in your browser.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* MATCH REQUESTS */}
            <section>
              <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-black tracking-[1.5px] text-[#39845c]">DONATION OPPORTUNITIES</p>
                  <h3 className="mt-1 text-xl font-black text-slate-900">Incoming match requests</h3>
                  <p className="mt-1 text-sm text-slate-500">Review the food details and accept or decline each request.</p>
                </div>
                <span className="text-xs font-bold text-slate-400">{matches.length} total</span>
              </div>

              {matches.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f0f7f1] text-2xl">🍱</div>
                  <h4 className="mt-4 font-black text-slate-800">No match requests yet</h4>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                    New donation matches will appear here when surplus food is matched with your NGO.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {matches.map((match) => (
                    <article key={match.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 sm:p-6">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-lg font-black text-slate-900">
                              {match.listing?.foodTypes?.join(', ') || 'Food donation'}
                            </h4>
                            <span className={`rounded-full px-3 py-1 text-[10px] font-black tracking-wide ${
                              match.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-700'
                                : match.status === 'ACCEPTED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {match.status}
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-slate-500">
                            From <span className="font-bold text-slate-700">{match.listing?.donor?.user?.name || 'Donor'}</span>
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {match.notifiedAt
                              ? new Date(match.notifiedAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : 'Recently received'}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:min-w-[210px]">
                          <div className="rounded-xl bg-[#f4f8f4] px-4 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Quantity</p>
                            <p className="mt-1 text-lg font-black text-[#236443]">{match.listing?.quantityKg ?? '—'} kg</p>
                          </div>
                          <div className="rounded-xl bg-slate-50 px-4 py-3">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Vehicle</p>
                            <p className="mt-1 text-sm font-bold text-slate-700">{match.listing?.vehicleNeeded || '—'}</p>
                          </div>
                        </div>
                      </div>

                      {match.status === 'ACCEPTED' && match.delivery && (
                        <div className="mt-5 flex flex-col justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 sm:flex-row sm:items-center">
                          <div>
                            <p className="text-sm font-black text-emerald-800">Delivery agent assigned</p>
                            <p className="mt-1 text-xs text-emerald-700">Delivery status: {match.delivery.status}</p>
                          </div>
                          <span className="text-xs font-bold text-emerald-700">Tracking available when picked up</span>
                        </div>
                      )}

                      {match.status === 'PENDING' && (
                        <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                          <button
                            type="button"
                            onClick={() => respond(match.id, 'ACCEPTED')}
                            className="flex-1 rounded-xl bg-[#236443] px-5 py-3 text-sm font-black text-white transition hover:bg-[#194e33]"
                          >
                            Accept donation
                          </button>
                          <button
                            type="button"
                            onClick={() => respond(match.id, 'DECLINED')}
                            className="flex-1 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT SIDEBAR */}
          <aside className="space-y-6 xl:sticky xl:top-28">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[1.5px] text-[#39845c]">ACTIVITY</p>
                  <h3 className="mt-1 text-lg font-black text-slate-900">Notifications</h3>
                </div>
                {notifications.length > 0 && (
                  <span className="rounded-full bg-[#eaf4ec] px-3 py-1.5 text-xs font-black text-[#236443]">
                    {notifications.length} new
                  </span>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="mt-5 rounded-xl bg-slate-50 p-4">
                  <p className="text-sm leading-6 text-slate-500">
                    No new notifications. New donation matches will appear here while you are online.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {notifications.map((notification) => (
                    <div key={notification.matchId} className="rounded-xl border border-[#dcebe0] bg-[#f5faf6] p-4">
                      <p className="text-sm font-bold leading-5 text-slate-800">
                        {notification.message || 'A new donation has been matched with your NGO.'}
                      </p>
                      {notification.foodTypes?.length > 0 && (
                        <p className="mt-2 text-xs text-slate-600">Food: {notification.foodTypes.join(', ')}</p>
                      )}
                      {notification.quantityKg != null && (
                        <p className="mt-1 text-xs text-slate-600">Quantity: {notification.quantityKg} kg</p>
                      )}
                      <p className="mt-2 text-[11px] text-slate-400">
                        {notification.receivedAt
                          ? new Date(notification.receivedAt).toLocaleTimeString('en-IN')
                          : 'Just now'}
                      </p>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setNotifications([])}
                    className="text-xs font-bold text-[#39845c] transition hover:text-[#153c30]"
                  >
                    Clear notifications
                  </button>
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-[#153c30] p-6 text-white shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xl">🤝</div>
              <h3 className="mt-5 text-lg font-black">Together, we reduce food waste.</h3>
              <p className="mt-2 text-sm leading-6 text-green-100/80">
                Every accepted donation helps redirect surplus food to people who need it.
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="font-black text-slate-900">Quick overview</h3>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Awaiting response</span>
                  <span className="font-black text-amber-600">{pending}</span>
                </div>
                <div className="h-px bg-slate-100" />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Accepted requests</span>
                  <span className="font-black text-[#236443]">{accepted}</span>
                </div>
                <div className="h-px bg-slate-100" />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Total received matches</span>
                  <span className="font-black text-slate-800">{matches.length}</span>
                </div>
              </div>
            </section>
          </aside>
        </div>

        <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>FoodBridge · Connecting surplus food with those in need.</p>
          <p>Every donation makes a difference.</p>
        </footer>
      </main>
    </div>
  );
}
