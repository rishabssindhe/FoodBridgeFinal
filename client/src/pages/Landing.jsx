
import { useNavigate, Link } from 'react-router-dom';

const STAGES = [
  { label: 'Listed', note: 'Donor posts what is left', done: true },
  { label: 'Matched', note: 'A nearby NGO accepts', done: true },
  { label: 'Picked up', note: 'Rider collects, live on map', done: true },
  { label: 'Delivered', note: 'Photo proof on arrival', done: false },
];

const FACTS = [
  { value: '78M tonnes', label: 'of food wasted every year' },
  { value: '200M people', label: 'go hungry every night' },
  { value: '60 minutes', label: 'our target from kitchen to delivery' },
];

const ROLES = [
  {
    title: 'Donors',
    text: 'Restaurants, caterers and events list what is left over in a few quick steps, then watch the rider arrive.',
  },
  {
    title: 'NGOs',
    text: 'See food available nearby, accept what you can use, and follow the delivery until it reaches your door.',
  },
  {
    title: 'Delivery agents',
    text: 'Take pickups close to you, share your live location, and confirm every drop with a photo.',
  },
];

function RouteIllustration() {
  return (
    <svg viewBox="0 0 440 300" className="w-full" role="img" aria-label="A delivery route from a donor to an NGO">
      <defs>
        <pattern id="fs-streets" width="44" height="44" patternUnits="userSpaceOnUse">
          <path d="M44 0H0V44" fill="none" stroke="rgb(255 255 255 / 0.07)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="440" height="300" fill="url(#fs-streets)" />
      <path d="M0 210C90 190 130 250 220 230S360 150 440 170" stroke="rgb(255 255 255 / 0.10)" strokeWidth="18" fill="none" />
      <path
        className="fs-route"
        d="M78 82C160 70 190 150 232 160S330 150 366 212"
        stroke="#F2B21D"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* donor */}
      <circle cx="78" cy="82" r="20" fill="#F6F7F3" />
      <circle cx="78" cy="82" r="7" fill="#1F6547" />
      <text x="78" y="124" textAnchor="middle" fill="#D7EADF" fontSize="13" fontWeight="600">Donor</text>
      {/* rider */}
      <g transform="translate(224 150)">
        <circle r="13" fill="#F2B21D" />
        <circle r="5" fill="#171B16" />
      </g>
      {/* ngo */}
      <circle cx="366" cy="212" r="20" fill="#F6F7F3" />
      <path d="M356 216c0-11 20-11 20 0" stroke="#1F6547" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M354 217h24" stroke="#1F6547" strokeWidth="3" strokeLinecap="round" />
      <text x="366" y="254" textAnchor="middle" fill="#D7EADF" fontSize="13" fontWeight="600">NGO</text>
    </svg>
  );
}

function FoodBridgeLogo({ footer = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`flex items-center justify-center rounded-xl bg-green-800 font-black text-white ${footer ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-lg'}`}>
        FB
      </div>
      <span className={`font-extrabold tracking-tight text-green-800 ${footer ? 'text-xl' : 'text-2xl'}`}>
        FoodBridge
      </span>
    </div>
  );
}

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen">
      {/* NAV */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <FoodBridgeLogo />

        <nav className="flex items-center gap-2 sm:gap-5">
          <Link to="/impact" className="hidden text-sm font-semibold text-gray-600 hover:text-green-700 sm:inline">
            Impact report
          </Link>

          <button
            onClick={() => navigate('/login')}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            Log in
          </button>

          <button
            onClick={() => navigate('/register')}
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
          >
            Get started
          </button>
        </nav>
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-14">
        <div className="fs-rise">
          <h1 className="text-[2.6rem] font-extrabold leading-[1.02] text-gray-900 sm:text-6xl">
            Surplus food, delivered to people who need it within the hour.
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
            FoodBridge matches what restaurants and caterers have left over with NGOs nearby, sends a
            rider, and lets everyone follow the delivery in real time.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={() => navigate('/register')}
              className="rounded-xl bg-green-600 px-7 py-3.5 text-base font-bold text-white shadow-md hover:bg-green-700"
            >
              Get started
            </button>

            <button
              onClick={() => navigate('/login')}
              className="rounded-xl border-2 border-green-600 px-7 py-3.5 text-base font-bold text-green-700 hover:bg-green-50"
            >
              Login
            </button>
          </div>
        </div>

        <div className="fs-rise overflow-hidden rounded-3xl bg-green-900 text-white shadow-xl" style={{ animationDelay: '0.12s' }}>
          <div className="fs-grain">
            <RouteIllustration />
          </div>

          <ol className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
            {STAGES.map((stage, i) => (
              <li key={stage.label} className="bg-green-900 p-4">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${stage.done ? 'bg-marigold-400' : 'bg-white/25'}`}
                    style={stage.done ? { backgroundColor: '#F2B21D' } : undefined}
                  />
                  <span className="text-sm font-bold">{stage.label}</span>
                </div>

                <p className="mt-1.5 text-xs leading-snug text-green-200">
                  {stage.note}
                </p>

                <span className="sr-only">
                  Step {i + 1} of {STAGES.length}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FACTS */}
      <section className="border-y border-gray-200 bg-white">
        <dl className="mx-auto grid max-w-6xl divide-gray-200 px-5 sm:grid-cols-3 sm:divide-x sm:px-8">
          {FACTS.map((fact) => (
            <div key={fact.value} className="py-7 sm:px-8 sm:first:pl-0 sm:last:pr-0">
              <dt className="font-display text-3xl font-extrabold text-green-800 sm:text-4xl">
                {fact.value}
              </dt>
              <dd className="mt-1 text-sm text-gray-600">
                {fact.label}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ROLES */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <h2 className="max-w-lg text-3xl font-extrabold text-gray-900 sm:text-4xl">
          One platform for everyone along the route.
        </h2>

        <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {ROLES.map((role) => (
            <div key={role.title} className="border-t-2 border-green-600 pt-4">
              <h3 className="text-xl font-bold text-gray-900">
                {role.title}
              </h3>
              <p className="mt-2 leading-relaxed text-gray-600">
                {role.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-gray-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-gray-500 sm:px-8">
          <FoodBridgeLogo footer />

          <Link to="/impact" className="font-semibold text-green-700 hover:underline">
            See our public impact report
          </Link>
        </div>
      </footer>
    </div>
  );
}
