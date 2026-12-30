import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ListChecks,
  Play,
  QrCode,
  Radio,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import jsQR from 'jsqr';
import providerService from '../services/providerService';
import centreService from '../services/centreService';
import { extractErrorMessage } from '../services/api';
import { formatTimeRange } from '../utils/formatters';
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

export default function ProviderDashboard() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('queue');
  const [centre, setCentre] = useState(null);
  const [hasProfile, setHasProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Profile Form State
  const [profileForm, setProfileForm] = useState({
    name: '',
    category: 'Healthcare',
    description: '',
    address: '',
    city: '',
    contactPhone: '',
    avgServiceMinutes: 15,
    openTime: '09:00',
    closeTime: '17:00',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Slots State
  const [slotDate, setSlotDate] = useState(todayIso());
  const [slotGenForm, setSlotGenForm] = useState({
    slotDate: todayIso(),
    startTime: '',
    endTime: '',
    slotDurationMinutes: '',
    maxCapacity: 1,
  });
  const [slots, setSlots] = useState([]);
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // Queue State
  const [queueDate, setQueueDate] = useState(todayIso());
  const [queueList, setQueueList] = useState([]);
  const [queueOverview, setQueueOverview] = useState(null);
  const [callingNext, setCallingNext] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [checkInCode, setCheckInCode] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const fetchQueueAndOverview = useCallback(async (centreId, dateStr) => {
    const [items, overview] = await Promise.all([
      providerService.getQueue(dateStr),
      centreService.getLiveQueue(centreId, dateStr),
    ]);
    setQueueList(items);
    setQueueOverview(overview);
  }, []);

  const handleWsUpdate = useCallback(
    (payload) => {
      setQueueOverview(payload);
      if (centre?.id && queueDate === todayIso()) {
        providerService.getQueue(queueDate).then(setQueueList).catch(() => {});
      }
    },
    [centre?.id, queueDate]
  );

  const { connectionState } = useQueueWebSocket(centre?.id, handleWsUpdate);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const myCentre = await providerService.getMyCentre();
      setCentre(myCentre);
      setHasProfile(true);
      setProfileForm({
        name: myCentre.name || '',
        category: myCentre.category || 'Healthcare',
        description: myCentre.description || '',
        address: myCentre.address || '',
        city: myCentre.city || '',
        contactPhone: myCentre.contactPhone || '',
        avgServiceMinutes: myCentre.avgServiceMinutes || 15,
        openTime: myCentre.openTime?.slice(0, 5) || '09:00',
        closeTime: myCentre.closeTime?.slice(0, 5) || '17:00',
      });

      const [slotItems] = await Promise.all([
        providerService.getMySlots(slotDate),
        fetchQueueAndOverview(myCentre.id, queueDate),
      ]);
      setSlots(slotItems);
    } catch (err) {
      if (err?.response?.status === 404) {
        setHasProfile(false);
        setActiveTab('profile');
      } else {
        setError(extractErrorMessage(err, 'Failed to load provider dashboard.'));
      }
    } finally {
      setLoading(false);
    }
  }, [fetchQueueAndOverview, queueDate, slotDate]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setError('');
    try {
      const saved = await providerService.upsertMyCentre({
        ...profileForm,
        avgServiceMinutes: Number(profileForm.avgServiceMinutes),
      });
      setCentre(saved);
      setHasProfile(true);
      showToast('Service centre profile saved!', 'success');
      if (activeTab === 'profile' && !hasProfile) {
        setActiveTab('slots');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleGenerateSlots = async (e) => {
    e.preventDefault();
    setGeneratingSlots(true);
    setError('');
    try {
      const payload = {
        slotDate: slotGenForm.slotDate,
        startTime: slotGenForm.startTime || null,
        endTime: slotGenForm.endTime || null,
        slotDurationMinutes: slotGenForm.slotDurationMinutes
          ? Number(slotGenForm.slotDurationMinutes)
          : null,
        maxCapacity: Number(slotGenForm.maxCapacity) || 1,
      };
      const generated = await providerService.generateSlots(payload);
      setSlotDate(slotGenForm.slotDate);
      setSlots(generated);
      showToast(`Slots ready for ${slotGenForm.slotDate} (${generated.length} total)`, 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate slots.'));
    } finally {
      setGeneratingSlots(false);
    }
  };

  const handleToggleSlotBlock = async (slotId) => {
    setError('');
    try {
      const updated = await providerService.toggleSlotBlock(slotId);
      setSlots((prev) => prev.map((s) => (s.id === slotId ? updated : s)));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update slot status.'));
    }
  };

  const handleCallNext = async () => {
    if (!centre) return;
    setCallingNext(true);
    setError('');
    try {
      const overview = await providerService.callNextToken(queueDate);
      setQueueOverview(overview);
      const items = await providerService.getQueue(queueDate);
      setQueueList(items);
      if (overview.currentlyServingToken) {
        showToast(`Now serving Token #${overview.currentlyServingToken}`, 'success');
      } else {
        showToast('Current token completed. Queue is now clear!', 'info');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not advance queue.'));
    } finally {
      setCallingNext(false);
    }
  };

  const handleAppointmentAction = async (appointmentId, action) => {
    if (!centre) return;
    setActionId(appointmentId);
    setError('');
    try {
      if (action === 'complete') await providerService.markCompleted(appointmentId);
      if (action === 'no-show') await providerService.markNoShow(appointmentId);
      if (action === 'cancel') await providerService.cancelAppointment(appointmentId);
      await fetchQueueAndOverview(centre.id, queueDate);
      showToast('Queue updated successfully.', 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update appointment status.'));
    } finally {
      setActionId(null);
    }
  };

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const submitCheckIn = useCallback(
    async (rawCode) => {
      const code = (rawCode ?? checkInCode).trim();
      if (!centre || !code) return;
      setCheckingIn(true);
      setError('');
      try {
        const updated = await providerService.checkInToken(code, queueDate);
        setCheckInCode('');
        await fetchQueueAndOverview(centre.id, queueDate);
        showToast(
          `Verified Token #${updated.tokenNumber} (${updated.customerName}) — Now SERVING`,
          'success'
        );
      } catch (err) {
        setError(extractErrorMessage(err, 'Unable to verify or check in token.'));
      } finally {
        setCheckingIn(false);
      }
    },
    [centre, checkInCode, fetchQueueAndOverview, queueDate, showToast]
  );

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return undefined;
    }

    let cancelled = false;
    let rafId = null;

    async function startScanner() {
      setScannerError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError('Camera access is unavailable. Please enter the code manually.');
        return;
      }
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const scanFrame = () => {
          if (cancelled || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (decoded?.data) {
              const value = decoded.data.trim();
              setScannerOpen(false);
              stopCamera();
              setCheckInCode(value);
              submitCheckIn(value);
              return;
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };
        rafId = requestAnimationFrame(scanFrame);
      } catch {
        setScannerError('Could not access the camera. Please check browser permissions or enter the code manually.');
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [scannerOpen, stopCamera, submitCheckIn]);

  if (loading) {
    return <LoadingSpinner fullScreen label="Loading provider console..." />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {centre ? centre.name : 'Provider Setup'}
            </h1>
            {centre && (
              <>
                <StatusBadge
                  status={centre.approved ? 'APPROVED' : 'PENDING'}
                  label={centre.approved ? 'Admin Approved' : 'Pending Approval'}
                />
                {!centre.active && <StatusBadge status="INACTIVE" label="Deactivated" />}
              </>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Manage your clinic profile, auto-generate daily slots, and call live queue tokens
          </p>
        </div>

        {centre && (
          <span
            className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-bold ${
              connectionState === 'LIVE'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Radio className={`h-3.5 w-3.5 ${connectionState === 'LIVE' ? 'animate-pulse' : ''}`} />
            {connectionState === 'LIVE' ? 'Live' : 'Connecting'}
          </span>
        )}
      </div>

      {centre && !centre.approved && (
        <Alert
          type="warning"
          message="Your service centre profile is pending Admin approval. Customers can browse and book once an Admin approves it."
          className="mb-5"
        />
      )}

      <Alert type="error" message={error} onClose={() => setError('')} className="mb-5" />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          disabled={!hasProfile}
          onClick={() => setActiveTab('queue')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'queue'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40'
          }`}
        >
          <ListChecks className="h-4 w-4" />
          Live Queue Manager
        </button>

        <button
          type="button"
          disabled={!hasProfile}
          onClick={() => setActiveTab('slots')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'slots'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40'
          }`}
        >
          <CalendarClock className="h-4 w-4" />
          Daily Time Slots
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'profile'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Service Centre Profile
        </button>
      </div>

      {/* TAB 1: LIVE QUEUE MANAGER */}
      {activeTab === 'queue' && centre && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl bg-blue-600 p-5 text-white shadow-sm">
              <p className="text-xs font-semibold uppercase text-blue-100">Now Serving</p>
              <p className="mt-1 text-4xl font-black">
                {queueOverview?.currentlyServingToken ? `#${queueOverview.currentlyServingToken}` : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Next Waiting</p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {queueOverview?.nextWaitingToken ? `#${queueOverview.nextWaitingToken}` : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Waiting Count</p>
              <p className="mt-1 text-3xl font-extrabold text-amber-600">
                {queueOverview?.waitingCount ?? 0}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Completed</p>
              <p className="mt-1 text-3xl font-extrabold text-emerald-600">
                {queueOverview?.completedCount ?? 0}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold text-slate-900">Token Queue</h2>
                <input
                  type="date"
                  value={queueDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setQueueDate(nextDate);
                    fetchQueueAndOverview(centre.id, nextDate).catch(() => {});
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
                />
              </div>

              <button
                type="button"
                disabled={callingNext || !centre.approved || (queueOverview?.waitingCount ?? 0) === 0}
                onClick={handleCallNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                {callingNext ? 'Advancing...' : 'Call Next Token'}
              </button>
            </div>

            {/* QR / Token Check-in Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitCheckIn();
              }}
              className="mb-5 flex flex-col gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
                <QrCode className="h-4 w-4 shrink-0 text-blue-600" />
                <span>QR / Token Check-in</span>
              </div>
              <input
                type="text"
                value={checkInCode}
                onChange={(e) => setCheckInCode(e.target.value)}
                placeholder="Scan QR or enter QF:id:token / #token"
                className="flex-1 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={checkingIn || !checkInCode.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {checkingIn ? 'Verifying...' : 'Check In'}
                </button>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <Camera className="h-4 w-4" />
                  Scan Camera
                </button>
              </div>
            </form>

            {queueList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                No appointments booked for {queueDate}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-3 pr-4">Token</th>
                      <th className="py-3 pr-4">Customer</th>
                      <th className="py-3 pr-4">Slot Time</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Notes</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {queueList.map((item) => (
                      <tr key={item.id} className={item.status === 'SERVING' ? 'bg-amber-50/50' : ''}>
                        <td className="py-3.5 pr-4 font-extrabold text-slate-900">#{item.tokenNumber}</td>
                        <td className="py-3.5 pr-4">
                          <p className="font-semibold text-slate-800">{item.customerName}</p>
                          {item.customerPhone && (
                            <p className="text-xs text-slate-500">{item.customerPhone}</p>
                          )}
                        </td>
                        <td className="py-3.5 pr-4 text-slate-600">
                          {formatTimeRange(item.slotStartTime, item.slotEndTime)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-500">{item.notes || '—'}</td>
                        <td className="py-3.5 text-right">
                          {(item.status === 'BOOKED' || item.status === 'SERVING') && (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={actionId === item.id}
                                onClick={() => handleAppointmentAction(item.id, 'complete')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Complete
                              </button>
                              <button
                                type="button"
                                disabled={actionId === item.id}
                                onClick={() => handleAppointmentAction(item.id, 'no-show')}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                No-Show
                              </button>
                              <button
                                type="button"
                                disabled={actionId === item.id}
                                onClick={() => handleAppointmentAction(item.id, 'cancel')}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DAILY TIME SLOTS */}
      {activeTab === 'slots' && centre && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleGenerateSlots}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1"
          >
            <h2 className="text-lg font-bold text-slate-900">Auto-Generate Daily Slots</h2>
            <p className="text-xs text-slate-500">
              Defaults to your profile hours ({formatTimeRange(centre.openTime, centre.closeTime)}) and{' '}
              {centre.avgServiceMinutes} min duration.
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
              <input
                type="date"
                min={todayIso()}
                required
                value={slotGenForm.slotDate}
                onChange={(e) => setSlotGenForm({ ...slotGenForm, slotDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Start Time (Optional)</label>
                <input
                  type="time"
                  value={slotGenForm.startTime}
                  onChange={(e) => setSlotGenForm({ ...slotGenForm, startTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">End Time (Optional)</label>
                <input
                  type="time"
                  value={slotGenForm.endTime}
                  onChange={(e) => setSlotGenForm({ ...slotGenForm, endTime: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Duration (min)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  placeholder={String(centre.avgServiceMinutes)}
                  value={slotGenForm.slotDurationMinutes}
                  onChange={(e) => setSlotGenForm({ ...slotGenForm, slotDurationMinutes: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Capacity / Slot</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={slotGenForm.maxCapacity}
                  onChange={(e) => setSlotGenForm({ ...slotGenForm, maxCapacity: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={generatingSlots}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {generatingSlots ? 'Generating...' : 'Generate Slots'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Published Slots</h2>
              <input
                type="date"
                value={slotDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setSlotDate(next);
                  providerService.getMySlots(next).then(setSlots).catch(() => {});
                }}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            {slots.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                No slots generated for {slotDate} yet. Use the slot generator to publish daily time slots.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {formatTimeRange(slot.startTime, slot.endTime)}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <StatusBadge status={slot.status} />
                        <span className="text-xs text-slate-500">
                          {slot.bookedCount}/{slot.maxCapacity}
                        </span>
                      </div>
                    </div>
                    {slot.bookedCount === 0 && (
                      <button
                        type="button"
                        onClick={() => handleToggleSlotBlock(slot.id)}
                        className="mt-3 rounded-lg border border-slate-200 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {slot.status === 'BLOCKED' ? 'Unblock Slot' : 'Block Slot'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SERVICE CENTRE PROFILE */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <h2 className="text-lg font-bold text-slate-900">
            {hasProfile ? 'Update Service Centre Profile' : 'Create Your Service Centre Profile'}
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Centre / Clinic Name *</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                placeholder="e.g. City Care Dental Clinic"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
              <select
                value={profileForm.category}
                onChange={(e) => setProfileForm({ ...profileForm, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="Healthcare">Healthcare</option>
                <option value="Dental">Dental</option>
                <option value="Diagnostics">Diagnostics</option>
                <option value="Auto Service">Auto Service</option>
                <option value="Government & Banking">Government &amp; Banking</option>
                <option value="Salon & Wellness">Salon &amp; Wellness</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={2}
              value={profileForm.description}
              onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
              placeholder="Services offered, doctors or counters available..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Street Address *</label>
              <input
                type="text"
                required
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                placeholder="42 MG Road, Indiranagar"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
              <input
                type="text"
                required
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                placeholder="Bengaluru"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Phone</label>
              <input
                type="tel"
                value={profileForm.contactPhone}
                onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Avg. Time / Token (min) *</label>
              <input
                type="number"
                required
                min={5}
                max={180}
                value={profileForm.avgServiceMinutes}
                onChange={(e) => setProfileForm({ ...profileForm, avgServiceMinutes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Open Time *</label>
              <input
                type="time"
                required
                value={profileForm.openTime}
                onChange={(e) => setProfileForm({ ...profileForm, openTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Close Time *</label>
              <input
                type="time"
                required
                value={profileForm.closeTime}
                onChange={(e) => setProfileForm({ ...profileForm, closeTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Centre Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Camera QR Scanner Modal */}
      {scannerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => setScannerOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setScannerOpen(false)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close scanner"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <QrCode className="h-5 w-5 text-blue-600" />
              Scan Customer QR Pass
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Point your camera at the customer&apos;s QR code to check them in as SERVING.
            </p>
            <div className="mt-4 overflow-hidden rounded-2xl bg-slate-900">
              {scannerError ? (
                <div className="p-6 text-center text-sm text-amber-200">{scannerError}</div>
              ) : (
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="aspect-video w-full object-cover"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
