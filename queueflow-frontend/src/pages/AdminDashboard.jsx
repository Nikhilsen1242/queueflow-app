import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  RotateCcw,
  Search,
  ShieldAlert,
  UserX,
  Users,
} from 'lucide-react';
import adminService from '../services/adminService';
import { extractErrorMessage } from '../services/api';
import { formatAddress, formatTimeRange } from '../utils/formatters';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Alert from '../components/Alert';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('centres');
  const [stats, setStats] = useState(null);
  const [providers, setProviders] = useState([]);
  const [users, setUsers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [centreSearch, setCentreSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [busyUserId, setBusyUserId] = useState(null);
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, providerList, userList, appointmentList] = await Promise.all([
        adminService.getStats(),
        adminService.getProviders(),
        adminService.getUsers(),
        adminService.getAppointments(),
      ]);
      setStats(statsData);
      setProviders(providerList);
      setUsers(userList);
      setAppointments(appointmentList);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin console data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleApproval = async (centreId, approved) => {
    setBusyId(centreId);
    setError('');
    try {
      const updated = await adminService.approveProvider(centreId, approved);
      setProviders((prev) =>
        prev.map((p) => (p.serviceCentreId === centreId ? updated : p))
      );
      const freshStats = await adminService.getStats();
      setStats(freshStats);
      showToast(
        approved
          ? `Approved '${updated.centreName}'`
          : `Revoked approval for '${updated.centreName}'`,
        approved ? 'success' : 'info'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update approval status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (centreId, active) => {
    setBusyId(centreId);
    setError('');
    try {
      const updated = await adminService.toggleActive(centreId, active);
      setProviders((prev) =>
        prev.map((p) => (p.serviceCentreId === centreId ? updated : p))
      );
      const freshStats = await adminService.getStats();
      setStats(freshStats);
      showToast(
        active
          ? `Activated '${updated.centreName}'`
          : `Deactivated '${updated.centreName}'`,
        'info'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update active status.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleUserActive = async (userId, active) => {
    setBusyUserId(userId);
    setError('');
    try {
      const updated = await adminService.toggleUserActive(userId, active);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      showToast(
        active
          ? `Restored account for ${updated.fullName}`
          : `Soft-deleted account for ${updated.fullName}`,
        'info'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user account status.'));
    } finally {
      setBusyUserId(null);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen label="Loading admin console..." />;
  }

  const normalizedSearch = centreSearch.trim().toLowerCase();
  const filteredProviders = providers.filter((p) => {
    const matchesStatus =
      filter === 'PENDING'
        ? !p.approved
        : filter === 'APPROVED'
          ? p.approved && p.active
          : filter === 'INACTIVE'
            ? !p.active
            : true;
    if (!matchesStatus) return false;
    if (!normalizedSearch) return true;
    return [p.centreName, p.category, p.city, p.address, p.ownerName, p.ownerEmail]
      .filter(Boolean)
      .some((field) => field.toLowerCase().includes(normalizedSearch));
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Admin Governance Console</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review, approve, and monitor registered clinics &amp; service centres
        </p>
      </div>

      <Alert type="error" message={error} onClose={() => setError('')} className="mb-6" />

      {/* Stats Grid */}
      {stats && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Registered Users</span>
              <Users className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats.totalCustomers + stats.totalProviders}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.totalCustomers} customers · {stats.totalProviders} providers
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Active Centres</span>
              <Building2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats.approvedActiveCentres}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Out of {stats.totalServiceCentres} registered centres
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Pending Approval</span>
              <ShieldAlert className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-600">
              {stats.pendingApprovalCentres}
            </p>
            <p className="mt-1 text-xs text-slate-500">Awaiting verification</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
              <span>Appointments</span>
              <CalendarCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              {stats.totalAppointments}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {stats.todayAppointments} today · {stats.completedAppointments} completed
            </p>
          </div>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('centres')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'centres'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Centres ({providers.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'users'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="h-4 w-4" />
          Users ({users.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('appointments')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'appointments'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          Appointments ({appointments.length})
        </button>
      </div>

      {/* TAB 1: CENTRES */}
      {activeTab === 'centres' && (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <h2 className="text-lg font-bold text-slate-900">Service Centres &amp; Providers</h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={centreSearch}
                onChange={(e) => setCentreSearch(e.target.value)}
                placeholder="Search centres, city, owner..."
                className="w-full rounded-xl border border-slate-300 py-1.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-56"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'PENDING', 'APPROVED', 'INACTIVE'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === f
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredProviders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No service centres match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-3 pr-4">Service Centre</th>
                  <th className="py-3 pr-4">Owner</th>
                  <th className="py-3 pr-4">Location &amp; Hours</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProviders.map((p) => (
                  <tr key={p.serviceCentreId}>
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-slate-900">{p.centreName}</p>
                      <p className="text-xs font-medium text-blue-600">{p.category}</p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-slate-800">{p.ownerName}</p>
                      <p className="text-xs text-slate-500">{p.ownerEmail}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-slate-600">
                      <p>{formatAddress(p.address, p.city)}</p>
                      <p className="text-slate-400">
                        {formatTimeRange(p.openTime, p.closeTime)} ({p.avgServiceMinutes}m/token)
                      </p>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge
                          status={p.approved ? 'APPROVED' : 'PENDING'}
                          label={p.approved ? 'Approved' : 'Pending'}
                        />
                        {!p.active && <StatusBadge status="INACTIVE" label="Inactive" />}
                      </div>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {!p.approved ? (
                          <button
                            type="button"
                            disabled={busyId === p.serviceCentreId}
                            onClick={() => handleApproval(p.serviceCentreId, true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === p.serviceCentreId}
                            onClick={() => handleApproval(p.serviceCentreId, false)}
                            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busyId === p.serviceCentreId}
                          onClick={() => handleToggleActive(p.serviceCentreId, !p.active)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                            p.active
                              ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {p.active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* TAB 2: USERS */}
      {activeTab === 'users' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">Customers &amp; Providers</h2>
            <p className="text-xs text-slate-500">
              Soft delete suspends sign-in without removing appointment history. Accounts can be restored anytime.
            </p>
          </div>

          {users.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No customer or provider accounts found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Phone</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className={!u.active ? 'bg-slate-50/70' : ''}>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">{u.phone || '—'}</td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge
                          status={u.active ? 'APPROVED' : 'INACTIVE'}
                          label={u.active ? 'Active' : 'Deleted'}
                        />
                      </td>
                      <td className="py-3.5 text-right">
                        {u.active ? (
                          <button
                            type="button"
                            disabled={busyUserId === u.id}
                            onClick={() => handleToggleUserActive(u.id, false)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Soft Delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyUserId === u.id}
                            onClick={() => handleToggleUserActive(u.id, true)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPOINTMENTS */}
      {activeTab === 'appointments' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">All Appointments</h2>
            <p className="text-xs text-slate-500">Platform-wide booking and token activity</p>
          </div>

          {appointments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No appointments have been booked yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 pr-4">Token</th>
                    <th className="py-3 pr-4">Customer</th>
                    <th className="py-3 pr-4">Service Centre</th>
                    <th className="py-3 pr-4">Date &amp; Slot</th>
                    <th className="py-3 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((appt) => (
                    <tr key={appt.id}>
                      <td className="py-3.5 pr-4 font-extrabold text-slate-900">#{appt.tokenNumber}</td>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-800">{appt.customerName}</p>
                        {appt.customerPhone && (
                          <p className="text-xs text-slate-500">{appt.customerPhone}</p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-slate-800">{appt.serviceCentreName}</p>
                        <p className="text-xs text-blue-600">{appt.serviceCentreCategory}</p>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-slate-600">
                        <p>{appt.appointmentDate}</p>
                        <p className="text-slate-400">
                          {formatTimeRange(appt.slotStartTime, appt.slotEndTime)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge status={appt.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
