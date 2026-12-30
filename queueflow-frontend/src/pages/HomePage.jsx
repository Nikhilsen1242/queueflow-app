import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, MapPin, Radio, Search } from 'lucide-react';
import centreService from '../services/centreService';
import { extractErrorMessage } from '../services/api';
import { formatAddress, formatTimeRange } from '../utils/formatters';
import LoadingSpinner from '../components/LoadingSpinner';
import Alert from '../components/Alert';

export default function HomePage() {
  const [centres, setCentres] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async (category = '', search = '') => {
    setLoading(true);
    setError('');
    try {
      const [centreList, categoryList] = await Promise.all([
        centreService.listCentres({ category, search }),
        centreService.listCategories(),
      ]);
      setCentres(centreList);
      setCategories(categoryList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load clinics and service centres.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData('', '');
  }, [loadData]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData(selectedCategory, searchInput);
  };

  const handleCategoryClick = (cat) => {
    const next = cat === selectedCategory ? '' : cat;
    setSelectedCategory(next);
    loadData(next, searchInput);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <section className="mb-8 rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-6 text-white shadow-lg sm:p-10">
        <div className="max-w-3xl">
          <div className="mb-3 inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            Live Queue &amp; Appointment Booking
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Skip the waiting room. Track your queue live.
          </h1>
          <p className="mt-3 text-sm text-blue-100 sm:text-base">
            Book verified time slots at clinics and service centres, receive an instant token number, and watch the live queue move in real time.
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by clinic name, city, or service..."
                className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Category Filter Pills */}
      {categories.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCategoryClick('')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              selectedCategory === ''
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <Alert type="error" message={error} onClose={() => setError('')} className="mb-6" />

      {loading ? (
        <LoadingSpinner label="Loading approved clinics and service centres..." />
      ) : centres.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-800">No centres found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try another city or category, or clear your current filters.
          </p>
          {(selectedCategory || searchInput.trim()) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setSearchInput('');
                loadData('', '');
              }}
              className="mt-4 inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {centres.map((centre) => (
            <div
              key={centre.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    {centre.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Radio className="h-3.5 w-3.5" />
                    Live Queue
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900">{centre.name}</h2>
                {centre.description && (
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{centre.description}</p>
                )}

                <div className="mt-4 space-y-2 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>{formatAddress(centre.address, centre.city)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      {formatTimeRange(centre.openTime, centre.closeTime)} · ~{centre.avgServiceMinutes} min/token
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={`/centres/${centre.id}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Book Slot
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={`/queue/centre/${centre.id}`}
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Live Board
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
