
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../utils/api';
import Logo from '../components/Logo';

const ROLE_OPTIONS = [
  { value: 'DONOR', title: 'Food donor', hint: 'Restaurant, caterer, event' },
  { value: 'NGO', title: 'NGO / Receiver', hint: 'Receive and distribute food' },
  { value: 'AGENT', title: 'Delivery agent', hint: 'Pick up and deliver' },
];

const captureLocation = () => {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          locationLat: position.coords.latitude,
          locationLng: position.coords.longitude,
        });
      },
      (err) => {
        console.warn('Location unavailable:', err.message);
        resolve(null);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  });
};

export default function Register() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'DONOR',
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const location = await captureLocation();

      const registrationData = {
        ...form,
        ...(location || {}),
      };

      await api.post('/auth/register', registrationData);

      navigate('/login');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Registration failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="fs-grain relative hidden flex-col justify-between bg-green-900 p-10 text-white lg:flex">
        <Link to="/" className="text-white">
          <Logo size={34} />
        </Link>

        <div className="max-w-md">
          <p className="font-display text-4xl font-extrabold leading-tight">
            Join the people closing the gap between surplus and hunger.
          </p>
          <p className="mt-4 text-green-200">
            Pick your role, and you are live in a minute.
          </p>
        </div>

        <svg
          viewBox="0 0 400 90"
          className="w-full opacity-90"
          aria-hidden="true"
        >
          <path
            d="M0 80H400"
            stroke="rgb(255 255 255 / 0.18)"
            strokeWidth="2"
          />
          <path
            d="M20 80C20 20 140 20 140 80M140 80C140 20 260 20 260 80M260 80C260 20 380 20 380 80"
            stroke="#F2B21D"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-8 inline-block text-green-800 lg:hidden"
          >
            <Logo />
          </Link>

          <h1 className="text-3xl font-extrabold text-gray-900">
            Create your account
          </h1>

          <p className="mb-7 mt-1.5 text-gray-500">
            Tell us who you are and how to reach you.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="reg-name"
                className="text-sm font-semibold text-gray-700"
              >
                Full Name
              </label>

              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                className="mt-1.5 w-full rounded-xl border px-4 py-3"
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="text-sm font-semibold text-gray-700"
              >
                Email
              </label>

              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                className="mt-1.5 w-full rounded-xl border px-4 py-3"
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
                required
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-phone"
                  className="text-sm font-semibold text-gray-700"
                >
                  Phone
                </label>

                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  className="mt-1.5 w-full rounded-xl border px-4 py-3"
                  onChange={(e) =>
                    setForm({ ...form, phone: e.target.value })
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="text-sm font-semibold text-gray-700"
                >
                  Password
                </label>

                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  className="mt-1.5 w-full rounded-xl border px-4 py-3"
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-semibold text-gray-700">
                I am a
              </legend>

              <div
                className="mt-2 grid gap-2.5 sm:grid-cols-3"
                role="radiogroup"
                aria-label="I am a"
              >
                {ROLE_OPTIONS.map((option) => {
                  const selected = form.role === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() =>
                        setForm({ ...form, role: option.value })
                      }
                      className={`rounded-xl border-2 px-3.5 py-3 text-left ${
                        selected
                          ? 'border-green-600 bg-green-50'
                          : 'border-gray-200 bg-white hover:border-green-300'
                      }`}
                    >
                      <span className="block text-sm font-bold text-gray-800">
                        {option.title}
                      </span>

                      <span className="mt-0.5 block text-xs leading-snug text-gray-500">
                        {option.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-green-600 py-3.5 font-bold text-white hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Register'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            Already have account?{' '}
            <Link
              to="/login"
              className="font-bold text-green-700 hover:underline"
            >
              Login here
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
