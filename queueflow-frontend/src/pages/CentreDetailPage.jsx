import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Phone, Radio, Users } from 'lucide-react';
import centreService from '../services/centreService';
import appointmentService from '../services/appointmentService';
import { extractErrorMessage } from '../services/api';
import { formatAddress, formatTimeRange } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useQueueWebSocket } from '../hooks/useQueueWebSocket';
import LoadingSpinner from '../components/LoadingSpinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';

function todayIso() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export default function CentreDetailPage() {
  const { centreId } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [centre, setCentre] = useState(null);
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [slots, setSlots] = useState([]);
  const [queueOverview, setQueueOverview] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState('');

  const handleQueueBroadcast = useCallback((update) => {
    setQueueOverview(update);
  }, []);

  const { connectionState } = useQueueWebSocket(centreId, handleQueueBroadcast);

  const loadCentreAndQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [centreData, queueData] = await Promise.all([
        centreService.getCentreById(centreId),
        centreService.getLiveQueue(centreId, todayIso()),
      ]);
      setCentre(centreData);
      setQueueOverview(queueData);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load service centre details.'));
    } finally {
      setLoading(false);
    }
  }, [centreId]);

  const loadSlots = useCallback(
    async (dateStr) => {
      setSlotsLoading(true);
      try {
        const list = await centreService.getCentreSlots(centreId, dateStr);
        setSlots(list);
      } catch (err) {
        setError(extractErrorMessage(err, 'Unable to load slots for selected date.'));
      } finally {
        setSlotsLoading(false);
      }
    },
    [centreId]
  );

  useEffect(() => {
    loadCentreAndQueue();
  }, [loadCentreAndQueue]);

  useEffect(() => {
    loadSlots(selectedDate);
    setSelectedSlotId(null);
  }, [selectedDate, loadSlots]);

  const handleBook = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role !== 'CUSTOMER') {
      setError('Only CUSTOMER accounts can book appointments.');
      return;
    }
    if (!selectedSlotId) {
      setError('Please select an available time slot first.');
      return;
    }

    setBooking(true);
    setError('');
    try {
      const created = await appointmentService.bookAppointment({
        timeSlotId: selectedSlotId,
        notes: notes.trim() || null,
      });
      showToast(`Appointment booked! Your Token Number is #${created.tokenNumber}`, 'success');
      navigate(`/queue/appointment/${created.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not complete booking.'));
      loadSlots(selectedDate);
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen label="Loading clinic details..." />;
  }

  if (!centre) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Alert type="error" message={error || 'Service centre not found.'} />
        <Link to="/" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600">
          <ArrowLeft className="h-4 w-4" /> Back to Explore
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Back to all centres
      </Link>

      <Alert type="error" message={error} onClose={() => setError('')} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Centre Info + Live Queue Snapshot */}
        <div className="space-y-6 lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              {centre.category}
            </span>
            <h1 className="mt-3 text-2xl font-bold text-slate-900">{centre.name}</h1>
            {centre.description && <p className="mt-2 text-sm text-slate-600">{centre.description}</p>}

            <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{formatAddress(centre.address, centre.city)}</span>
              </div>
              {centre.contactPhone && (
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                  <span>{centre.contactPhone}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  {formatTimeRange(centre.openTime, centre.closeTime)} (~{centre.avgServiceMinutes} min/token)
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Today&apos;s Live Queue</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  connectionState === 'LIVE'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Radio className={`h-3 w-3 ${connectionState === 'LIVE' ? 'animate-pulse' : ''}`} />
                {connectionState === 'LIVE' ? 'Live' : 'Connecting'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-500">Now Serving</p>
                <p className="mt-1 text-2xl font-extrabold text-blue-600">
                  {queueOverview?.currentlyServingToken ? `#${queueOverview.currentlyServingToken}` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5 text-center">
                <p className="text-xs font-medium text-slate-500">Waiting</p>
                <p className="mt-1 flex items-center justify-center gap-1 text-2xl font-extrabold text-slate-800">
                  <Users className="h-5 w-5 text-slate-400" />
                  {queueOverview?.waitingCount ?? 0}
                </p>
              </div>
            </div>

            <Link
              to={`/queue/centre/${centre.id}`}
              className="mt-4 block w-full rounded-xl border border-slate-200 py-2 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Open Full Queue Display
            </Link>
          </div>
        </div>

        {/* Right: Slot Selection & Booking */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Select an Appointment Slot</h2>
              <p className="text-sm text-slate-500">Instant token assignment with double-booking protection</p>
            </div>
            <input
              type="date"
              min={todayIso()}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {slotsLoading ? (
            <LoadingSpinner label="Loading available time slots..." />
          ) : slots.length === 0 ? (
            <div className="my-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <p className="font-semibold text-slate-700">No slots published for {selectedDate}</p>
              <p className="mt-1 text-sm text-slate-500">Try choosing another date.</p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {slots.map((slot) => {
                const isAvailable = slot.status === 'AVAILABLE' && slot.remainingCapacity > 0;
                const isSelected = selectedSlotId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() => setSelectedSlotId(slot.id)}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      !isAvailable
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60'
                        : isSelected
                          ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
                          : 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40'
                    }`}
                  >
                    <span className="text-sm font-bold text-slate-900">
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </span>
                    <div className="mt-2 flex w-full items-center justify-between gap-1">
                      <StatusBadge status={slot.status} />
                      {slot.maxCapacity > 1 && (
                        <span className="text-[11px] font-medium text-slate-500">
                          {slot.remainingCapacity}/{slot.maxCapacity} left
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5">
            <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-slate-700">
              Visit Notes (Optional)
            </label>
            <textarea
              id="notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Briefly mention the reason for your visit..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />

            <div className="mt-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                {selectedSlotId
                  ? 'Slot selected. Click confirm to lock your token.'
                  : 'Select an available green slot above to proceed.'}
              </p>
              <button
                type="button"
                disabled={booking || !selectedSlotId}
                onClick={handleBook}
                className="w-full rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {booking ? 'Booking...' : isAuthenticated ? 'Confirm & Get Token' : 'Sign In to Book'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
