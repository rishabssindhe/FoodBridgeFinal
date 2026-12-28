
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import Logo from '../components/Logo';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const captureLocation = () => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', form);

      login(res.data.user, res.data.token);

      // Capture and save the user's current location.
      try {
        const location = await captureLocation();

        if (location) {
          await api.patch('/auth/location', location);
          console.log('Account location updated:', location);
        } else {
          console.warn('Location permission denied or unavailable.');
        }
      } catch (locationError) {
        console.warn(
          'Could not save account location:',
          locationError.response?.data?.message ||
            locationError.message
        );
      }

      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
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
            Food that would have been thrown away is already on its way.
          </p>
          <p className="mt-4 text-green-200">
            Log in to pick up where you left off.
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
            Welcome back
          </h1>

          <p className="mb-7 mt-1.5 text-gray-500">
            Login to your account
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
                htmlFor="login-email"
                className="text-sm font-semibold text-gray-700"
              >
                Email
              </label>

              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="mt-1.5 w-full rounded-xl border px-4 py-3"
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="text-sm font-semibold text-gray-700"
              >
                Password
              </label>

              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                className="mt-1.5 w-full rounded-xl border px-4 py-3"
                onChange={(e) =>
                  setForm({ ...form, password: e.target.value })
                }
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-green-600 py-3.5 font-bold text-white hover:bg-green-700 disabled:opacity-50"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            No account?{' '}
            <Link
              to="/register"
              className="font-bold text-green-700 hover:underline"
            >
              Register here
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
