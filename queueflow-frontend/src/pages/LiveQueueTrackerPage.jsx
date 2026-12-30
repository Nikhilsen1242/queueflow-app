import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BellRing, Clock, Radio, Ticket, Users } from 'lucide-react';
import appointmentService from '../services/appointmentService';
import centreService from '../services/centreService';
import { extractErrorMessage } from '../services/api';
import { formatTimeRange } from '../utils/formatters';
import { useQueueWebSocket } from '../hooks/useQueueWebSocket';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';

export default function LiveQueueTrackerPage() {
  const { appointmentId, centreId: routeCentreId } = useParams();
  const { showToast } = useToast();

  const [appointment, setAppointment] = useState(null);
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const prevServingRef = useRef(null);

  const activeCentreId = routeCentreId || appointment?.serviceCentreId;

  const handleQueueUpdate = useCallback(
    (payload) => {
      setQueue(payload);
      if (appointment) {
        const myToken = appointment.tokenNumber;
        if (payload.currentlyServingToken === myToken && prevServingRef.current !== myToken) {
          showToast(`It's your turn! Token #${myToken} is now being served.`, 'success', 8000);
          setAppointment((prev) => (prev ? { ...prev, status: 'SERVING' } : prev));
        } else if (
          prevServingRef.current === myToken &&
          payload.currentlyServingToken !== myToken &&
          !payload.waitingTokens?.includes(myToken)
        ) {
          appointmentService
            .getAppointmentById(appointment.id)
            .then((fresh) => setAppointment(fresh))
            .catch(() => {});
        } else if (payload.nextWaitingToken === myToken && prevServingRef.current !== payload.currentlyServingToken) {
          showToast(`Heads up! Your Token #${myToken} is next in line.`, 'info', 6000);
        }
      }
      prevServingRef.current = payload.currentlyServingToken;
    },
    [appointment, showToast]
  );

  const { connectionState } = useQueueWebSocket(activeCentreId, handleQueueUpdate);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (appointmentId) {
          const appt = await appointmentService.getAppointmentById(appointmentId);
          if (!mounted) return;
          setAppointment(appt);
          const overview = await centreService.getLiveQueue(appt.serviceCentreId, appt.appointmentDate);
          if (!mounted) return;
          setQueue(overview);
          prevServingRef.current = overview.currentlyServingToken;
        } else if (routeCentreId) {
          const overview = await centreService.getLiveQueue(routeCentreId);
          if (!mounted) return;
          setQueue(overview);
          prevServingRef.current = overview.currentlyServingToken;
        }
      } catch (err) {
        if (mounted) {
          setError(extractErrorMessage(err, 'Failed to load live queue details.'));
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [appointmentId, routeCentreId]);

  if (loading) {
    return <LoadingSpinner fullScreen label="Connecting to live queue..." />;
  }

  if (error || !queue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Alert type="error" message={error || 'Live queue unavailable.'} />
        <Link to="/" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600">
          <ArrowLeft className="h-4 w-4" /> Back to Explore
        </Link>
      </div>
    );
  }

  // Compute tokens ahead & estimated wait time dynamically
  const myToken = appointment?.tokenNumber;
  const isMyTurn = myToken && queue.currentlyServingToken === myToken;
  const waitingAhead = myToken
    ? (queue.waitingTokens || []).filter((t) => t < myToken).length
    : 0;
  const servingOffset = queue.currentlyServingToken && myToken && myToken > queue.currentlyServingToken ? 1 : 0;
  const estimatedWaitMinutes =
    !myToken || appointment?.status === 'COMPLETED' || appointment?.status === 'CANCELLED' || isMyTurn
      ? 0
      : (waitingAhead + servingOffset) * (queue.avgServiceMinutes || 15);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-5 flex items-center justify-between">
        <Link
          to={appointment ? '/customer' : `/centres/${queue.serviceCentreId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {appointment ? 'Back to My Appointments' : 'Back to Service Centre'}
        </Link>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            connectionState === 'LIVE'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          <Radio className={`h-3.5 w-3.5 ${connectionState === 'LIVE' ? 'animate-pulse' : ''}`} />
          {connectionState === 'LIVE' ? 'Live' : 'Connecting'}
        </span>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">{queue.category}</span>
            <h1 className="text-2xl font-bold text-slate-900">{queue.serviceCentreName}</h1>
            <p className="text-xs text-slate-500">
              Queue Date: {queue.queueDate} · Avg. {queue.avgServiceMinutes} min/token
            </p>
          </div>
          {appointment && <StatusBadge status={isMyTurn ? 'SERVING' : appointment.status} />}
        </div>

        {isMyTurn && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
            <BellRing className="h-6 w-6 shrink-0 animate-bounce text-emerald-600" />
            <div>
              <p className="text-sm font-bold">It&apos;s your turn now! Please proceed to the counter.</p>
              <p className="text-xs text-emerald-700">Token #{myToken} is currently being served.</p>
            </div>
          </div>
        )}

        {/* Primary Live Metrics */}
        <div className={`mt-6 grid gap-4 ${appointment ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">Currently Serving Token</p>
            <p className="mt-2 text-5xl font-black tracking-tight">
              {queue.currentlyServingToken ? `#${queue.currentlyServingToken}` : '—'}
            </p>
            <p className="mt-2 text-xs text-blue-100">
              {queue.nextWaitingToken ? `Next in line: #${queue.nextWaitingToken}` : 'No tokens waiting'}
            </p>
          </div>

          {appointment && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Ticket className="h-4 w-4 text-blue-600" />
                Your Token Number
              </div>
              <p className="mt-2 text-5xl font-black tracking-tight text-slate-900">#{myToken}</p>
              <p className="mt-2 text-xs text-slate-500">
                Slot: {formatTimeRange(appointment.slotStartTime, appointment.slotEndTime)}
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Clock className="h-4 w-4 text-amber-600" />
              {appointment ? 'Estimated Wait Time' : 'Waiting in Queue'}
            </div>
            {appointment ? (
              <>
                <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">
                  {isMyTurn
                    ? '0 min'
                    : appointment.status === 'BOOKED'
                      ? `~${estimatedWaitMinutes} min`
                      : '—'}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {appointment.status === 'BOOKED'
                    ? `${waitingAhead} waiting token${waitingAhead === 1 ? '' : 's'} ahead of you`
                    : `Status: ${appointment.status}`}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">{queue.waitingCount}</p>
                <p className="mt-2 text-xs text-slate-500">{queue.completedCount} served today</p>
              </>
            )}
          </div>
        </div>

        {/* Waiting Queue Strip */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Users className="h-4 w-4 text-slate-500" />
              Upcoming Waiting Queue ({queue.waitingCount})
            </h2>
            <span className="text-xs text-slate-500">Completed today: {queue.completedCount}</span>
          </div>

          {queue.waitingTokens?.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {queue.waitingTokens.map((t) => (
                <span
                  key={t}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                    t === myToken
                      ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                      : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  #{t} {t === myToken ? '(You)' : ''}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No waiting tokens in the queue right now.</p>
          )}
        </div>
      </div>
    </div>
  );
}
