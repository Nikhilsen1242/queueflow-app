import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, QrCode, Radio, Search, Ticket, X, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import appointmentService from '../services/appointmentService';
import { extractErrorMessage } from '../services/api';
import { formatAddress, formatTimeRange } from '../utils/formatters';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';

export default function CustomerDashboard() {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [qrAppointment, setQrAppointment] = useState(null);
  const [error, setError] = useState('');

  const getCheckInCode = (appt) => `QF:${appt.id}:${appt.tokenNumber}`;

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await appointmentService.getMyAppointments();
      setAppointments(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch your appointments.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleCancel = async (appointmentId) => {
    setCancellingId(appointmentId);
    setError('');
    try {
      const updated = await appointmentService.cancelAppointment(appointmentId);
      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? updated : a)));
      showToast(`Cancelled Token #${updated.tokenNumber}`, 'info');
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to cancel appointment.'));
    } finally {
      setCancellingId(null);
    }
  };

  const filtered =
    filterStatus === 'ALL'
      ? appointments
      : appointments.filter((a) => a.status === filterStatus);

  const upcomingCount = appointments.filter((a) => a.status === 'BOOKED' || a.status === 'SERVING').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Appointments &amp; Tokens</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track live queues in real time or manage your upcoming bookings ({upcomingCount} active)
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Search className="h-4 w-4" />
          Browse Clinics &amp; Book
        </Link>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} className="mb-5" />

      <div className="mb-5 flex flex-wrap gap-2">
        {['ALL', 'BOOKED', 'SERVING', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filterStatus === st
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your appointment history..." />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-800">No appointments found</p>
          <p className="mt-1 text-sm text-slate-500">
            Explore approved clinics and service centres to book your first slot.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Find a Service Centre
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((appt) => (
            <div
              key={appt.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-200">
                  <span className="text-[10px] font-bold uppercase">Token</span>
                  <span className="text-lg font-extrabold leading-none">#{appt.tokenNumber}</span>
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{appt.serviceCentreName}</h2>
                    <StatusBadge status={appt.status} />
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-blue-600">{appt.serviceCentreCategory}</p>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {appt.appointmentDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimeRange(appt.slotStartTime, appt.slotEndTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {formatAddress(appt.serviceCentreAddress)}
                    </span>
                  </div>
                  {appt.notes && <p className="mt-2 text-xs italic text-slate-500">Note: {appt.notes}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {(appt.status === 'BOOKED' || appt.status === 'SERVING') && (
                  <>
                    <button
                      type="button"
                      onClick={() => setQrAppointment(appt)}
                      title="Show QR Code for counter check-in"
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <span className="rounded bg-white p-0.5 shadow-sm">
                        <QRCodeSVG value={getCheckInCode(appt)} size={28} level="M" />
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <QrCode className="h-3.5 w-3.5" />
                        QR Pass
                      </span>
                    </button>

                    <Link
                      to={`/queue/appointment/${appt.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      Track Live Queue
                    </Link>
                  </>
                )}

                {appt.status === 'BOOKED' && (
                  <button
                    type="button"
                    disabled={cancellingId === appt.id}
                    onClick={() => handleCancel(appt.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {cancellingId === appt.id ? 'Cancelling...' : 'Cancel'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* QR Check-in Pass Modal */}
      {qrAppointment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setQrAppointment(null)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrAppointment(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close QR modal"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase text-blue-700">
              Token #{qrAppointment.tokenNumber}
            </span>
            <h3 className="mt-2 text-lg font-bold text-slate-900">{qrAppointment.serviceCentreName}</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {qrAppointment.appointmentDate} · {formatTimeRange(qrAppointment.slotStartTime, qrAppointment.slotEndTime)}
            </p>

            <div className="mx-auto my-5 inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <QRCodeSVG
                value={getCheckInCode(qrAppointment)}
                size={200}
                level="H"
                includeMargin
              />
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Check-in Code
              </p>
              <p className="font-mono text-sm font-bold text-slate-800">
                {getCheckInCode(qrAppointment)}
              </p>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Show this QR code at the reception counter to check in and start your turn.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
