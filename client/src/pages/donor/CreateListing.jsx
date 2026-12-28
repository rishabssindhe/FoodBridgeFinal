
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

const FOOD_OPTIONS = [
  'Rice',
  'Dal / Curry',
  'Roti / Bread',
  'Biryani',
  'Snacks',
  'Sweets',
  'Mixed / Other',
];

const DONOR_OPTIONS = [
  {
    value: 'RESTAURANT',
    label: 'Restaurant',
    icon: '🍽️',
    description: 'Restaurants and food outlets',
  },
  {
    value: 'WEDDING',
    label: 'Wedding / Event',
    icon: '💒',
    description: 'Weddings and celebrations',
  },
  {
    value: 'CLOUD_KITCHEN',
    label: 'Cloud Kitchen',
    icon: '☁️',
    description: 'Online food businesses',
  },
  {
    value: 'CATERER',
    label: 'Caterer',
    icon: '🍱',
    description: 'Catering services',
  },
  {
    value: 'EVENT',
    label: 'Corporate Canteen',
    icon: '🏢',
    description: 'Office and institutional meals',
  },
];

const getVehicle = (kg) => {
  if (!kg || kg <= 0) return '';
  if (kg <= 30) return '🚴 Bike (up to 30kg)';
  if (kg <= 60) return '🛵 Scooter / Auto (30-60kg)';
  return '🚚 Tempo / Mini Truck (60kg+)';
};

const STEPS = [
  'Donor type',
  'Food details',
  'Quantity',
  'Pickup',
];

export default function CreateListing() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    donorType: '',
    foodTypes: [],
    quantityKg: '',
    pickupTiming: 'NOW',
    expiryHours: 3,
  });

  const toggleFood = (food) => {
    setForm((prev) => ({
      ...prev,
      foodTypes: prev.foodTypes.includes(food)
        ? prev.foodTypes.filter((f) => f !== food)
        : [...prev.foodTypes, food],
    }));
  };

  const handleSubmit = async () => {
    const quantity = form.quantityKg.trim() === '' ? NaN : Number(form.quantityKg);
    const expiry = Number(form.expiryHours);

    if (!form.donorType) {
      setError('Please select your donor category.');
      setStep(1);
      return;
    }

    if (form.foodTypes.length === 0) {
      setError('Please select at least one food type.');
      setStep(2);
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Please enter a valid food quantity.');
      setStep(3);
      return;
    }

    if (!Number.isInteger(expiry) || expiry < 1 || expiry > 24) {
      setError('Food expiry must be between 1 and 24 hours.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await api.post('/listings', {
        ...form,
        quantityKg: quantity,
        expiryHours: expiry,
      });

      navigate('/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to create listing'
      );
    } finally {
      setLoading(false);
    }
  };

  const quantity = form.quantityKg.trim() === '' ? NaN : Number(form.quantityKg);
  const selectedVehicle = getVehicle(quantity);

  const goBack = () => {
    setError('');

    if (step === 1) {
      navigate('/dashboard');
    } else {
      setStep((prev) => prev - 1);
    }
  };

  const goNext = (nextStep) => {
    setError('');
    setStep(nextStep);
  };

  return (
    <div className="min-h-screen bg-[#f5f7f4] text-slate-800">

      {/* TOP NAVIGATION */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-4 flex items-center justify-between">

          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-11 h-11 rounded-xl bg-[#153c30] text-white flex items-center justify-center font-black text-lg">
              FB
            </div>

            <div>
              <h1 className="text-xl font-black tracking-tight text-[#153c30]">
                FoodBridge
              </h1>
              <p className="text-[11px] text-slate-400">
                Food sharing platform
              </p>
            </div>
          </button>

          <button
            onClick={() => navigate('/dashboard')}
            className="text-sm font-semibold text-slate-500 hover:text-[#236443] transition"
          >
            Exit to dashboard
          </button>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-10">

        {/* PAGE INTRO */}
        <section className="mb-8">
          <button
            onClick={goBack}
            className="text-sm font-semibold text-[#39845c] hover:text-[#153c30] flex items-center gap-2 mb-5"
          >
            <span>←</span>
            {step === 1 ? 'Back to dashboard' : 'Previous step'}
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold tracking-[2px] text-[#39845c] mb-2">
                MAKE A DIFFERENCE
              </p>

              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900">
                Create a food donation
              </h2>

              <p className="text-slate-500 mt-3 max-w-2xl text-sm sm:text-base leading-6">
                Share your surplus food with nearby NGOs. Provide a few details
                and we'll help coordinate the collection.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 w-fit">
              <p className="text-xs text-slate-400 font-semibold">
                YOUR PROGRESS
              </p>
              <p className="text-lg font-black text-[#236443] mt-1">
                Step {step} <span className="text-slate-300">/ 4</span>
              </p>
            </div>
          </div>
        </section>

        {/* PROGRESS INDICATOR */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 mb-8 shadow-sm">

          <div className="hidden sm:grid grid-cols-4 gap-3 mb-5">
            {STEPS.map((label, index) => {
              const number = index + 1;
              const completed = number < step;
              const active = number === step;

              return (
                <div key={label} className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sm font-black ${
                      completed || active
                        ? 'bg-[#236443] text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {completed ? '✓' : number}
                  </div>

                  <div>
                    <p className={`text-xs font-bold ${
                      active || completed
                        ? 'text-[#236443]'
                        : 'text-slate-400'
                    }`}>
                      STEP {number}
                    </p>
                    <p className={`text-sm font-semibold ${
                      active ? 'text-slate-900' : 'text-slate-500'
                    }`}>
                      {label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="sm:hidden flex justify-between text-xs font-bold text-slate-500 mb-3">
            <span>{STEPS[step - 1]}</span>
            <span>{Math.round((step / 4) * 100)}% complete</span>
          </div>

          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#39845c] rounded-full transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </section>

        {/* MAIN LAYOUT */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-7 items-start">

          {/* FORM AREA */}
          <section className="min-w-0">

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-xl mb-5 flex items-start gap-3">
                <span className="font-black">!</span>
                <p className="text-sm font-medium">{error}</p>
              </div>
            )}

            {/* STEP 1: DONOR TYPE */}
            {step === 1 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                <div className="mb-7">
                  <p className="text-xs text-[#39845c] font-bold tracking-wider">
                    STEP 01
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    Where is the food coming from?
                  </h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Select the category that best describes your establishment.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {DONOR_OPTIONS.map((option) => {
                    const selected = form.donorType === option.value;

                    return (
                      <button
                        key={option.value}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            donorType: option.value,
                          }));
                          goNext(2);
                        }}
                        className={`relative text-left p-5 rounded-xl border-2 transition-all duration-200 hover:-translate-y-0.5 ${
                          selected
                            ? 'border-[#39845c] bg-[#f0f7f1]'
                            : 'border-slate-200 hover:border-[#9ac7a7] bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="w-12 h-12 bg-[#f0f7f1] rounded-xl flex items-center justify-center text-2xl">
                            {option.icon}
                          </div>

                          {selected && (
                            <span className="text-[#236443] font-black">✓</span>
                          )}
                        </div>

                        <h4 className="font-bold text-slate-900 mt-4">
                          {option.label}
                        </h4>

                        <p className="text-xs text-slate-500 mt-1">
                          {option.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

              </div>
            )}

            {/* STEP 2: FOOD TYPES */}
            {step === 2 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                <div className="mb-7">
                  <p className="text-xs text-[#39845c] font-bold tracking-wider">
                    STEP 02
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    What food are you donating?
                  </h3>
                  <p className="text-sm text-slate-500 mt-2">
                    You can select multiple food categories.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                  {FOOD_OPTIONS.map((food, index) => {
                    const selected = form.foodTypes.includes(food);

                    const foodIcons = ['🍚', '🍛', '🫓', '🍲', '🥪', '🍬', '🍱'];

                    return (
                      <button
                        key={food}
                        onClick={() => toggleFood(food)}
                        className={`flex items-center gap-4 px-5 py-4 rounded-xl border-2 text-left transition ${
                          selected
                            ? 'border-[#39845c] bg-[#f0f7f1] text-[#236443]'
                            : 'border-slate-200 hover:border-[#9ac7a7] text-slate-700'
                        }`}
                      >
                        <span className="text-2xl">
                          {foodIcons[index]}
                        </span>

                        <span className="flex-1 font-semibold text-sm">
                          {food}
                        </span>

                        <span className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-black ${
                          selected
                            ? 'bg-[#236443] border-[#236443] text-white'
                            : 'border-slate-300 text-transparent'
                        }`}>
                          ✓
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between mb-5">
                  <p className="text-sm text-slate-500">
                    Selected: <strong className="text-[#236443]">{form.foodTypes.length}</strong>
                  </p>

                  <button
                    onClick={() =>
                      setForm((prev) => ({ ...prev, foodTypes: [] }))
                    }
                    className="text-xs font-bold text-slate-400 hover:text-red-500"
                  >
                    Clear selection
                  </button>
                </div>

                <button
                  onClick={() => goNext(3)}
                  disabled={form.foodTypes.length === 0}
                  className="w-full bg-[#236443] hover:bg-[#194e33] text-white py-4 rounded-xl font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Continue to quantity →
                </button>

              </div>
            )}

            {/* STEP 3: QUANTITY */}
            {step === 3 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                <div className="mb-7">
                  <p className="text-xs text-[#39845c] font-bold tracking-wider">
                    STEP 03
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    How much food is available?
                  </h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Enter the approximate total weight of your donation.
                  </p>
                </div>

                <div className="max-w-xl">
                  <div className="flex items-center justify-between gap-4 mb-3">
                    <label htmlFor="quantity-slider" className="text-sm font-bold text-slate-700">
                      Total food quantity
                    </label>
                    <span className="text-lg font-black text-[#236443] tabular-nums">
                      {Number.isFinite(quantity) && quantity > 0 ? `${quantity} kg` : 'Select quantity'}
                    </span>
                  </div>

                  {/* Quantity slider — same simple control style as a duration slider */}
                  <input
                    id="quantity-slider"
                    type="range"
                    min="1"
                    max="200"
                    step="1"
                    value={
                      Number.isFinite(quantity) && quantity > 0
                        ? Math.min(200, Math.max(1, quantity))
                        : 1
                    }
                    onChange={(e) => {
                      setError('');
                      setForm((prev) => ({
                        ...prev,
                        quantityKg: e.target.value,
                      }));
                    }}
                    className="w-full h-2 rounded-lg cursor-pointer accent-[#236443]"
                  />

                  <div className="flex justify-between text-xs text-slate-400 mt-2">
                    <span>1 kg</span>
                    <span>100 kg</span>
                    <span>200 kg</span>
                  </div>

                  {/* Manual entry remains available and is synced with the slider */}
                  <div className="mt-6">
                    <label htmlFor="quantity-manual" className="block text-sm font-semibold text-slate-600 mb-2">
                      Or enter the exact quantity
                    </label>
                    <div className="relative">
                      <input
                        id="quantity-manual"
                        type="number"
                        min="0.1"
                        step="0.1"
                        inputMode="decimal"
                        placeholder="Enter quantity"
                        value={form.quantityKg}
                        onChange={(e) => {
                          setError('');
                          setForm((prev) => ({
                            ...prev,
                            quantityKg: e.target.value,
                          }));
                        }}
                        className="w-full border-2 border-slate-200 rounded-xl px-5 py-4 pr-16 text-xl font-bold text-slate-900 focus:outline-none focus:border-[#39845c] transition"
                      />
                      <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                        KG
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      You can type values above 200 kg here; the slider is capped at 200 kg.
                    </p>
                  </div>
                </div>

                {form.quantityKg && Number.isFinite(quantity) && quantity > 0 && (
                  <div className="mt-7 bg-[#f0f7f1] border border-[#d6eadb] rounded-2xl p-6 max-w-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-2xl">
                        🚚
                      </div>

                      <div>
                        <p className="text-xs text-slate-500 font-semibold">
                          RECOMMENDED TRANSPORT
                        </p>
                        <p className="font-black text-[#236443] mt-1">
                          {selectedVehicle}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 mt-4 leading-5">
                      FoodBridge automatically suggests a vehicle based on your donation weight.
                    </p>
                  </div>
                )}

                <button
                  onClick={() => goNext(4)}
                  disabled={
                    !form.quantityKg ||
                    !Number.isFinite(quantity) ||
                    quantity <= 0
                  }
                  className="w-full mt-8 bg-[#236443] hover:bg-[#194e33] text-white py-4 rounded-xl font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Continue to pickup details →
                </button>

              </div>
            )}

            {/* STEP 4: PICKUP DETAILS */}
            {step === 4 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">

                <div className="mb-7">
                  <p className="text-xs text-[#39845c] font-bold tracking-wider">
                    STEP 04
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    When can the food be collected?
                  </h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Choose the pickup availability and food safety duration.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">

                  <button
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        pickupTiming: 'NOW',
                      }))
                    }
                    className={`text-left p-6 rounded-xl border-2 transition ${
                      form.pickupTiming === 'NOW'
                        ? 'border-[#39845c] bg-[#f0f7f1]'
                        : 'border-slate-200 hover:border-[#9ac7a7]'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-3xl">⚡</span>
                      {form.pickupTiming === 'NOW' && (
                        <span className="text-[#236443] font-black">✓</span>
                      )}
                    </div>

                    <h4 className="font-black text-slate-900 mt-4">
                      Right Now
                    </h4>
                    <p className="text-xs text-slate-500 mt-2 leading-5">
                      Agent can collect the donation as soon as possible.
                    </p>
                  </button>

                  <button
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        pickupTiming: 'SCHEDULED_MORNING',
                      }))
                    }
                    className={`text-left p-6 rounded-xl border-2 transition ${
                      form.pickupTiming === 'SCHEDULED_MORNING'
                        ? 'border-[#39845c] bg-[#f0f7f1]'
                        : 'border-slate-200 hover:border-[#9ac7a7]'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-3xl">🌅</span>
                      {form.pickupTiming === 'SCHEDULED_MORNING' && (
                        <span className="text-[#236443] font-black">✓</span>
                      )}
                    </div>

                    <h4 className="font-black text-slate-900 mt-4">
                      Later / Next Morning
                    </h4>
                    <p className="text-xs text-slate-500 mt-2 leading-5">
                      Schedule the collection for 6 AM.
                    </p>
                  </button>

                </div>

                <div className="border-t border-slate-100 pt-7">
                  <label className="text-sm font-bold text-slate-700">
                    Food safety duration
                  </label>

                  <p className="text-xs text-slate-500 mt-1 mb-3">
                    How many hours will the food remain safe for consumption?
                  </p>

                  <div className="relative max-w-xs">
                    <input
                      type="number"
                      min="1"
                      max="24"
                      value={form.expiryHours}
                      onChange={(e) => {
                        setError('');
                        setForm((prev) => ({
                          ...prev,
                          expiryHours: e.target.value === ''
                            ? ''
                            : parseInt(e.target.value, 10),
                        }));
                      }}
                      className="w-full border-2 border-slate-200 rounded-xl px-4 py-4 pr-20 text-xl font-black focus:outline-none focus:border-[#39845c]"
                    />

                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                      HOURS
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 mt-2">
                    Enter a value between 1 and 24 hours.
                  </p>
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={
                    loading ||
                    !Number.isInteger(Number(form.expiryHours)) ||
                    Number(form.expiryHours) < 1 ||
                    Number(form.expiryHours) > 24
                  }
                  className="w-full mt-8 bg-[#236443] hover:bg-[#194e33] text-white py-4 rounded-xl font-bold transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="animate-spin">◌</span>
                      Submitting donation...
                    </>
                  ) : (
                    <>✓ Submit donation</>
                  )}
                </button>

              </div>
            )}

          </section>

          {/* DONATION SUMMARY SIDEBAR */}
          <aside className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm xl:sticky xl:top-28">

            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#f0f7f1] flex items-center justify-center text-xl">
                📋
              </div>

              <div>
                <h3 className="font-black text-slate-900">
                  Donation summary
                </h3>
                <p className="text-xs text-slate-400">
                  Your current details
                </p>
              </div>
            </div>

            <div className="space-y-5">

              <div>
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Donor category
                </p>
                <p className="text-sm font-bold text-slate-800 mt-1">
                  {DONOR_OPTIONS.find(
                    (option) => option.value === form.donorType
                  )?.label || 'Not selected'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Food types
                </p>
                {form.foodTypes.length > 0 ? (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {form.foodTypes.map((food) => (
                      <span
                        key={food}
                        className="text-xs font-semibold bg-[#f0f7f1] text-[#236443] px-3 py-2 rounded-lg"
                      >
                        {food}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 mt-1">
                    Not selected
                  </p>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Quantity
                </p>
                <p className="text-2xl font-black text-[#236443] mt-1">
                  {form.quantityKg ? `${form.quantityKg} kg` : '—'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Suggested vehicle
                </p>
                <p className="text-sm font-bold text-slate-800 mt-1">
                  {selectedVehicle || 'Pending quantity'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Pickup schedule
                </p>
                <p className="text-sm font-bold text-slate-800 mt-1">
                  {form.pickupTiming === 'NOW'
                    ? 'Right Now'
                    : 'Next Morning · 6 AM'}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">
                  Food expiry
                </p>
                <p className="text-sm font-bold text-slate-800 mt-1">
                  {form.expiryHours || '—'} hours
                </p>
              </div>

            </div>

            <div className="mt-7 bg-[#f0f7f1] rounded-xl p-4">
              <p className="text-sm font-bold text-[#236443]">
                Good food deserves a second chance.
              </p>
              <p className="text-xs text-slate-600 mt-2 leading-5">
                Your contribution helps reduce food waste and connects surplus meals with people who need them.
              </p>
            </div>

          </aside>

        </div>

        {/* FOOTER */}
        <footer className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-2 text-xs text-slate-400">
          <p>FoodBridge · Connecting surplus food with those in need.</p>
          <p>Every donation makes a difference.</p>
        </footer>

      </main>
    </div>
  );
}
