import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  Flag,
  Image as ImageIcon,
  Layers,
  Loader2,
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { fetchAdminDashboardApi, isOTPAllow } from '../services/animalStorage';
import { formatListingPrice } from '../utils/formatters';
import OtpVerificationModal from './OtpVerificationModal';
import SubpageHeader from './SubpageHeader';

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatShortDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '—';
  }
}

export default function AdminDashboardScreen({
  userProfile = null,
  onBack,
  onSelectListing,
  onDeleteListing,
  onRestoreListing,
}) {
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'listings' | 'reported' | 'users' | 'visitors'
  const [visitStep, setVisitStep] = useState('day'); // 'day' | 'week' | 'month' | 'year'
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);

  const adminPhone = userProfile?.phone || '';

  const handleRequestDelete = async (item) => {
    if (isOTPAllow) {
      setPendingDelete(item);
      return;
    }
    try {
      await onDeleteListing(item.id, '1234');
      loadDashboard();
    } catch (err) {
      setError(err?.message || 'Failed to delete listing.');
    }
  };

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await fetchAdminDashboardApi(adminPhone);
      setDashboard(data);
    } catch (err) {
      setError(err?.message || 'Failed to load backend dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, [adminPhone]);

  useEffect(() => {
    let active = true;
    fetchAdminDashboardApi(adminPhone)
      .then((data) => {
        if (active) {
          setDashboard(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err?.message || 'Failed to load backend dashboard.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [adminPhone]);

  const stats = dashboard?.stats || {};
  const dbEngine = stats.databaseEngine || 'Database';
  const freeTier = stats.freeTier || {};
  const storageUsedBytes = Number(freeTier.storageUsedBytes ?? stats.dbFileSizeBytes ?? 0);
  const storageLimitBytes = Number(freeTier.storageLimitBytes || 1024 * 1024 * 1024);
  const storageUsedPct = Math.min(100, (storageUsedBytes / storageLimitBytes) * 100);
  const apiCallsMonth = Number(freeTier.apiCallsMonth ?? 0);
  const apiBandwidthBytesMonth = Number(freeTier.apiBandwidthBytesMonth ?? 0);
  const bandwidthLimitBytes = Number(freeTier.bandwidthLimitBytes || 5 * 1024 * 1024 * 1024);
  const bandwidthUsedPct = Math.min(100, (apiBandwidthBytesMonth / bandwidthLimitBytes) * 100);
  const allAnimals = useMemo(() => dashboard?.animals || [], [dashboard?.animals]);
  const reportedAnimals = useMemo(
    () => allAnimals.filter((a) => a.isReported),
    [allAnimals]
  );
  const users = useMemo(() => dashboard?.users || [], [dashboard?.users]);
  const categoryBreakdown = useMemo(
    () => dashboard?.categoryBreakdown || [],
    [dashboard?.categoryBreakdown]
  );
  const customCategories = useMemo(
    () => dashboard?.customCategories || [],
    [dashboard?.customCategories]
  );
  const analytics = dashboard?.analytics || {};
  const analyticsSummary = analytics.summary || {};
  const analyticsSeries = useMemo(
    () => analytics.series || {},
    [analytics.series]
  );
  const analyticsPerUser = useMemo(
    () => analytics.perUser || [],
    [analytics.perUser]
  );

  const sortedPerUser = useMemo(() => {
    const fieldMap = {
      day: 'dayCount',
      week: 'weekCount',
      month: 'monthCount',
      year: 'yearCount',
    };
    const key = fieldMap[visitStep] || 'totalCount';
    return [...analyticsPerUser].sort(
      (a, b) =>
        (b[key] ?? 0) - (a[key] ?? 0) || (b.totalCount ?? 0) - (a.totalCount ?? 0)
    );
  }, [analyticsPerUser, visitStep]);

  const activeStepSeries = useMemo(
    () => analyticsSeries[visitStep] || [],
    [analyticsSeries, visitStep]
  );
  const maxStepVisits = useMemo(
    () => Math.max(1, ...activeStepSeries.map((s) => s.visits || 0)),
    [activeStepSeries]
  );

  const filteredAnimals = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allAnimals;
    return allAnimals.filter(
      (a) =>
        a.breedName?.toLowerCase().includes(q) ||
        a.category?.toLowerCase().includes(q) ||
        a.phone?.toLowerCase().includes(q) ||
        a.areaName?.toLowerCase().includes(q)
    );
  }, [allAnimals, searchTerm]);

  const maxCatCount = useMemo(() => {
    return Math.max(1, ...categoryBreakdown.map((c) => c.count));
  }, [categoryBreakdown]);

  return (
    <>
      <SubpageHeader
        title="Backend Dashboard"
        subtitle={
          userProfile?.phone
            ? `Admin (${userProfile.phone}) • ${dbEngine} + FastAPI`
            : `${dbEngine} + FastAPI • Direct Dashboard View`
        }
        onBack={onBack}
        rightContent={
          <div className="flex items-center gap-2">
            <a
              href="/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-[#D8CFBE] bg-white px-3.5 py-1.5 text-xs font-bold text-[#1F2933] shadow-xs transition-colors hover:border-[#2D5A3D] hover:bg-[#EAF2EC] sm:inline-flex"
            >
              <span>API Docs</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#2D5A3D]" />
            </a>

            <button
              type="button"
              onClick={loadDashboard}
              disabled={isLoading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#2D5A3D] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#22462F] disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-[1640px] space-y-6 px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
        {error ? (
          <div className="rounded-3xl border border-red-200 bg-white p-6 text-center">
            <p className="text-base font-extrabold text-red-700">{error}</p>
            <button
              type="button"
              onClick={loadDashboard}
              className="mt-3 rounded-full bg-[#2D5A3D] px-5 py-2 text-xs font-bold text-white"
            >
              Retry
            </button>
          </div>
        ) : isLoading && !dashboard ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-[#2D5A3D]" />
            <p className="text-sm font-semibold text-[#5F6C72]">
              Loading backend metrics…
            </p>
          </div>
        ) : (
          <>
            {/* Top KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    Total Listings
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
                    <Layers className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#1F2933] sm:text-3xl">
                  {stats.totalListings ?? 0}
                </p>
                <p className="mt-1 text-xs font-medium text-[#5F6C72]">
                  {stats.activeListings ?? 0} active • {stats.userPostedListings ?? 0} user posted
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    Reported Queue
                  </span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      (stats.reportedListings ?? 0) > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#EAF2EC] text-[#2D5A3D]'
                    }`}
                  >
                    <Flag className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#1F2933] sm:text-3xl">
                  {stats.reportedListings ?? 0}
                </p>
                <p className="mt-1 text-xs font-medium text-[#5F6C72]">
                  {stats.freeListings ?? 0} free • {stats.paidListings ?? 0} paid
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    Registered Users
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
                    <Users className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#1F2933] sm:text-3xl">
                  {stats.totalUsers ?? 0}
                </p>
                <p className="mt-1 text-xs font-medium text-[#5F6C72]">
                  {stats.customCategoriesCount ?? 0} custom categories
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    {dbEngine} Storage
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
                    <Database className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#1F2933] sm:text-3xl">
                  {formatBytes(stats.dbFileSizeBytes)}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-[#5F6C72]">
                  <ImageIcon className="h-3.5 w-3.5 text-[#2D5A3D]" />
                  <span>
                    {stats.totalImages ?? 0} images ({formatBytes(stats.totalImageBytes)})
                  </span>
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs sm:col-span-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wide text-[#5F6C72] uppercase">
                    Site Visitors
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
                    <Activity className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#1F2933] sm:text-3xl">
                  {analyticsSummary.totalUniqueVisitors ?? 0}
                </p>
                <p className="mt-1 text-xs font-medium text-[#5F6C72]">
                  {analyticsSummary.day?.uniqueUsers ?? 0} today •{' '}
                  {analyticsSummary.totalVisits ?? 0} total visits
                </p>
              </div>
            </div>

            {/* Section Tabs + Right-side Free Tier Capacity Summary */}
            <div className="flex flex-col gap-3 border-b border-[#E5DEC9] pb-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'overview', label: 'Overview & Categories' },
                  { id: 'listings', label: `All Listings (${allAnimals.length})` },
                  { id: 'reported', label: `Reported (${reportedAnimals.length})` },
                  { id: 'users', label: `Users (${users.length})` },
                  {
                    id: 'visitors',
                    label: `Visitors (${analyticsSummary.totalUniqueVisitors ?? 0})`,
                  },
                ].map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                        isActive
                          ? 'bg-[#2D5A3D] text-white shadow-xs'
                          : 'border border-[#D8CFBE] bg-white text-[#4A555B] hover:border-[#2D5A3D] hover:bg-[#EAF2EC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Right Side: Free Tier Storage & API Usage */}
              <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#E5DEC9] bg-white px-3.5 py-2 shadow-2xs">
                <div className="min-w-[170px] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1F2933]">
                    <span className="text-[#5F6C72]">Free DB Storage</span>
                    <span className="text-[#2D5A3D]">
                      {formatBytes(storageUsedBytes)} / 1 GB ({storageUsedPct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE2]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        storageUsedPct > 85
                          ? 'bg-red-600'
                          : storageUsedPct > 65
                          ? 'bg-amber-500'
                          : 'bg-[#2D5A3D]'
                      }`}
                      style={{ width: `${Math.max(storageUsedPct, 2)}%` }}
                    />
                  </div>
                </div>

                <div className="hidden h-7 w-px bg-[#E5DEC9] sm:block" />

                <div className="min-w-[165px] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#1F2933]">
                    <span className="text-[#5F6C72]">API ({apiCallsMonth.toLocaleString()} calls)</span>
                    <span className="text-[#2D5A3D]">
                      {formatBytes(apiBandwidthBytesMonth)} / 5 GB
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE2]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        bandwidthUsedPct > 85
                          ? 'bg-red-600'
                          : bandwidthUsedPct > 65
                          ? 'bg-amber-500'
                          : 'bg-[#2D5A3D]'
                      }`}
                      style={{ width: `${Math.max(bandwidthUsedPct, 2)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Tab 1: Overview & Categories */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs lg:col-span-7">
                  <h2 className="text-base font-extrabold text-[#1F2933]">
                    Listings by Category
                  </h2>
                  <p className="text-xs text-[#5F6C72]">
                    Live distribution stored in {dbEngine}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                    {categoryBreakdown.map((item) => {
                      const pct = Math.round((item.count / maxCatCount) * 100);
                      return (
                        <div key={item.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold text-[#1F2933]">
                            <span>{item.category}</span>
                            <span className="text-[#2D5A3D]">{item.count}</span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1ECE2]">
                            <div
                              className="h-full rounded-full bg-[#2D5A3D] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-5 lg:col-span-5">
                  <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs">
                    <h2 className="text-base font-extrabold text-[#1F2933]">
                      Database &amp; Image Engine
                    </h2>
                    <div className="mt-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">Database Engine</span>
                        <span className="font-extrabold text-[#2D5A3D]">
                          {dbEngine} ({dbEngine === 'PostgreSQL' ? 'Cloud' : 'Free Local'})
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">DB File Size</span>
                        <span className="font-extrabold text-[#1F2933]">
                          {formatBytes(stats.dbFileSizeBytes)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">Sample BLOB Images</span>
                        <span className="font-extrabold text-[#1F2933]">
                          {stats.sampleImages ?? 0}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">User Uploaded BLOBs</span>
                        <span className="font-extrabold text-[#1F2933]">
                          {stats.uploadedImages ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs">
                    <h2 className="text-base font-extrabold text-[#1F2933]">
                      Custom Categories ({customCategories.length})
                    </h2>
                    {customCategories.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {customCategories.map((cat) => (
                          <span
                            key={cat.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFBE] bg-[#FAF7F2] px-3 py-1 text-xs font-bold text-[#1F2933]"
                          >
                            <span>{cat.emoji}</span>
                            <span>{cat.label}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#6B767B]">
                        No custom categories created yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: All Listings */}
            {activeTab === 'listings' && (
              <div className="space-y-4">
                <div className="relative max-w-md">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B767B]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by breed, category, phone, or area..."
                    className="min-h-[44px] w-full rounded-xl border border-[#D8CFBE] bg-white py-2 pr-4 pl-10 text-sm font-medium text-[#1F2933] placeholder:text-[#9AA3A7] focus:border-[#2D5A3D] focus:outline-none"
                  />
                </div>

                <div className="overflow-x-auto rounded-3xl border border-[#E5DEC9] bg-white shadow-xs">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-[#EFEAE0] bg-[#FAF7F2] text-[11px] font-extrabold tracking-wide text-[#5F6C72] uppercase">
                      <tr>
                        <th className="px-4 py-3">Listing</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3">Area</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Updated</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EDE4]">
                      {filteredAnimals.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAF7F2]/70">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.image}
                                alt={item.breedName}
                                className="animated-photo-frame h-11 w-14 shrink-0 rounded-lg object-contain"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-bold text-[#1F2933]">
                                  {item.breedName}
                                </p>
                                <p className="truncate text-[11px] text-[#6B767B]">
                                  {item.id}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#4A555B]">
                            {item.category}
                          </td>
                          <td className="px-4 py-3 font-extrabold text-[#2D5A3D]">
                            {formatListingPrice(item)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1F2933]">
                            {item.phone}
                          </td>
                          <td className="px-4 py-3 text-[#5F6C72]">
                            {item.areaName || '—'}
                          </td>
                          <td className="px-4 py-3">
                            {item.isReported ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                <AlertTriangle className="h-3 w-3" />
                                Reported
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2EC] px-2.5 py-0.5 text-[11px] font-bold text-[#2D5A3D]">
                                <CheckCircle2 className="h-3 w-3" />
                                Active
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[#6B767B]">
                            {formatShortDate(item.updatedAt)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              {!item.isReported && (
                                <button
                                  type="button"
                                  onClick={() => onSelectListing(item)}
                                  title="View listing"
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D8CFBE] bg-white px-2.5 font-bold text-[#1F2933] hover:bg-[#EAF2EC]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>View</span>
                                </button>
                              )}
                              {item.isReported && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onRestoreListing(
                                      item.id,
                                      'Approved by admin from backend dashboard'
                                    );
                                    loadDashboard();
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2D5A3D] px-2.5 font-bold text-white hover:bg-[#22462F]"
                                >
                                  Restore
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRequestDelete(item)}
                                title="Delete listing"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 3: Reported Queue */}
            {activeTab === 'reported' && (
              <div className="space-y-4">
                {reportedAnimals.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {reportedAnimals.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-2xl border-2 border-amber-300 bg-white p-4 shadow-xs"
                      >
                        <div className="flex gap-3">
                          <img
                            src={item.image}
                            alt={item.breedName}
                            className="animated-photo-frame h-20 w-24 shrink-0 rounded-xl object-contain"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                              <Flag className="h-3 w-3" />
                              Reported
                            </span>
                            <h3 className="mt-1 truncate text-sm font-extrabold text-[#1F2933]">
                              {item.breedName}
                            </h3>
                            <p className="text-xs text-[#5F6C72]">
                              {item.phone} • {formatListingPrice(item)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                          <p className="font-extrabold">Reason:</p>
                          <p className="mt-0.5">{item.reportReason || 'No comment'}</p>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await onRestoreListing(
                                item.id,
                                'Approved by admin from backend dashboard'
                              );
                              loadDashboard();
                            }}
                            className="min-h-[40px] flex-1 rounded-xl bg-[#2D5A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#22462F]"
                          >
                            Approve &amp; Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(item)}
                            className="min-h-[40px] flex-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-3 rounded-2xl border border-[#DCE8DF] bg-[#F3F8F4] px-5 py-4 text-sm font-semibold text-[#2D5A3D]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Zero reported listings in queue.</span>
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Registered Users */}
            {activeTab === 'users' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {users.map((u) => (
                  <div
                    key={u.phone}
                    className="flex items-start gap-3.5 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs"
                  >
                    <div className="animated-photo-frame flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#E5DEC9]">
                      {u.photo ? (
                        <img
                          src={u.photo}
                          alt={u.name || u.phone}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-6 w-6 text-[#2D5A3D]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-extrabold text-[#1F2933]">
                          {u.name || 'Unnamed User'}
                        </p>
                        <span className="shrink-0 rounded-full bg-[#EAF2EC] px-2.5 py-0.5 text-[11px] font-bold text-[#2D5A3D]">
                          {u.listingsCount} listings
                        </span>
                      </div>
                      <p className="mt-0.5 font-bold text-[#2D5A3D]">{u.phone}</p>
                      {u.email && (
                        <p className="mt-0.5 truncate text-[#5F6C72]">{u.email}</p>
                      )}
                      {u.description && (
                        <p className="mt-1.5 line-clamp-2 text-[#4A555B]">
                          {u.description}
                        </p>
                      )}
                      {u.lastLocationArea ? (
                        <div className="mt-2 rounded-xl border border-[#EFEAE0] bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] text-[#1F2933]">
                          <p className="flex items-center gap-1 font-bold text-[#2D5A3D]">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">{u.lastLocationArea}</span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#6B767B]">
                            {typeof u.lastLat === 'number' && typeof u.lastLng === 'number'
                              ? `${u.lastLat.toFixed(4)}, ${u.lastLng.toFixed(4)} • `
                              : ''}
                            {u.locationUpdatedAt
                              ? `Updated ${formatShortDate(u.locationUpdatedAt)}`
                              : ''}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[#8A9499]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>No location updated yet</span>
                        </p>
                      )}
                      <p className="mt-2 text-[10px] font-medium text-[#8A9499]">
                        Last updated: {formatShortDate(u.updatedAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tab 5: Website Visitors & Frequency (Day / Week / Month / Year) */}
            {activeTab === 'visitors' && (
              <div className="space-y-5">
                {/* 4 Step Cards: Day / Week / Month / Year */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {[
                    { id: 'day', title: 'Today (Day)', data: analyticsSummary.day },
                    { id: 'week', title: 'This Week (7d)', data: analyticsSummary.week },
                    { id: 'month', title: 'This Month', data: analyticsSummary.month },
                    { id: 'year', title: 'This Year', data: analyticsSummary.year },
                  ].map((step) => {
                    const isSelected = visitStep === step.id;
                    const uCount = step.data?.uniqueUsers ?? 0;
                    const vCount = step.data?.totalVisits ?? 0;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setVisitStep(step.id)}
                        className={`rounded-2xl border p-4 text-left transition-all ${
                          isSelected
                            ? 'border-[#2D5A3D] bg-[#EAF2EC]/70 ring-1 ring-[#2D5A3D] shadow-sm'
                            : 'border-[#E5DEC9] bg-white hover:border-[#C2B79E]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold tracking-wide text-[#5F6C72] uppercase">
                            {step.title}
                          </span>
                          <BarChart3
                            className={`h-4 w-4 ${
                              isSelected ? 'text-[#2D5A3D]' : 'text-[#8A9499]'
                            }`}
                          />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-[#1F2933]">
                          {uCount}{' '}
                          <span className="text-xs font-bold text-[#5F6C72]">
                            {uCount === 1 ? 'user' : 'users'}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[#2D5A3D]">
                          {vCount} total {vCount === 1 ? 'visit' : 'visits'}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Traffic Chart + Google Analytics Status */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-extrabold text-[#1F2933]">
                          Visit Trend ({visitStep.toUpperCase()} Step)
                        </h3>
                        <p className="text-xs text-[#5F6C72]">
                          Unique users &amp; page visits tracked directly in {dbEngine}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-[#FAF7F2] p-1 ring-1 ring-[#E5DEC9]">
                        {['day', 'week', 'month', 'year'].map((stepKey) => (
                          <button
                            key={stepKey}
                            type="button"
                            onClick={() => setVisitStep(stepKey)}
                            className={`rounded-full px-3 py-1 text-xs font-bold capitalize transition-colors ${
                              visitStep === stepKey
                                ? 'bg-[#2D5A3D] text-white'
                                : 'text-[#5F6C72] hover:text-[#1F2933]'
                            }`}
                          >
                            {stepKey}
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeStepSeries.length > 0 ? (
                      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                        {activeStepSeries.map((bucket) => {
                          const heightPct = Math.round(
                            ((bucket.visits || 0) / maxStepVisits) * 100
                          );
                          return (
                            <div
                              key={bucket.label}
                              className="flex flex-col items-center rounded-2xl border border-[#EFEAE0] bg-[#FAF7F2] p-3"
                            >
                              <div className="flex h-24 w-full items-end justify-center">
                                <div
                                  className="w-7 rounded-t-lg bg-[#2D5A3D] transition-all"
                                  style={{
                                    height: `${bucket.visits > 0 ? Math.max(12, heightPct) : 4}%`,
                                    opacity: bucket.visits > 0 ? 1 : 0.25,
                                  }}
                                  title={`${bucket.visits} visits • ${bucket.uniqueUsers} users`}
                                />
                              </div>
                              <p className="mt-2 text-xs font-extrabold text-[#1F2933]">
                                {bucket.visits}
                              </p>
                              <p className="text-[10px] font-semibold text-[#2D5A3D]">
                                {bucket.uniqueUsers} users
                              </p>
                              <p className="mt-1 text-[11px] font-bold text-[#5F6C72]">
                                {bucket.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-4 text-xs text-[#6B767B]">
                        No visits recorded in this timeframe yet.
                      </p>
                    )}
                  </div>

                  {/* Google Analytics 4 Integration Card */}
                  <div className="rounded-3xl border border-[#E5DEC9] bg-white p-5 shadow-xs lg:col-span-4">
                    <h3 className="text-base font-extrabold text-[#1F2933]">
                      Analytics Engine &amp; GA4
                    </h3>
                    <p className="mt-1 text-xs text-[#5F6C72]">
                      Built-in DB visitor counter is always live. Optional free Google Analytics 4 sync is also supported.
                    </p>

                    <div className="mt-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">Built-in Tracker</span>
                        <span className="font-extrabold text-[#1F6E43]">Active ({dbEngine})</span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5">
                        <span className="font-semibold text-[#5F6C72]">Google Analytics (GA4)</span>
                        <span
                          className={`font-extrabold ${
                            analytics.gaMeasurementId ? 'text-[#1F6E43]' : 'text-amber-700'
                          }`}
                        >
                          {analytics.gaMeasurementId
                            ? `Connected (${analytics.gaMeasurementId})`
                            : 'Optional (Not Set)'}
                        </span>
                      </div>
                      {!analytics.gaMeasurementId && (
                        <p className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F2] p-3 text-[11px] leading-relaxed text-[#5F6C72]">
                          To mirror visits to Google Analytics for free, create a GA4 property at{' '}
                          <strong>analytics.google.com</strong> and add{' '}
                          <code className="rounded bg-white px-1 py-0.5 font-bold text-[#2D5A3D]">
                            GA_MEASUREMENT_ID=G-XXXX
                          </code>{' '}
                          in Render Environment Variables.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Per-User Frequency Table (Day / Week / Month / Year) */}
                <div className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-white shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] px-5 py-4">
                    <div>
                      <h3 className="text-base font-extrabold text-[#1F2933]">
                        Per-User Visit Frequency ({sortedPerUser.length})
                      </h3>
                      <p className="text-xs text-[#5F6C72]">
                        Number of times each visitor accessed the website across Day, Week, Month &amp; Year
                      </p>
                    </div>
                  </div>

                  {sortedPerUser.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="border-b border-[#EFEAE0] bg-[#FAF7F2] text-[11px] font-bold tracking-wider text-[#5F6C72] uppercase">
                          <tr>
                            <th className="px-4 py-3">Visitor / User</th>
                            <th className="px-4 py-3">Device &amp; Area</th>
                            <th className="px-4 py-3 text-center">Day</th>
                            <th className="px-4 py-3 text-center">Week</th>
                            <th className="px-4 py-3 text-center">Month</th>
                            <th className="px-4 py-3 text-center">Year</th>
                            <th className="px-4 py-3 text-center">Total</th>
                            <th className="px-4 py-3">Last Visit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2EDE4]">
                          {sortedPerUser.map((v) => (
                            <tr key={v.visitorId} className="hover:bg-[#FAF7F2]">
                              <td className="px-4 py-3">
                                <p className="font-extrabold text-[#1F2933]">
                                  {v.displayName}
                                </p>
                                <p className="text-[11px] text-[#6B767B]">
                                  {v.phone || v.visitorId}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF2EC] px-2 py-0.5 text-[11px] font-bold text-[#2D5A3D]">
                                  {v.deviceType === 'Mobile' ? (
                                    <Smartphone className="h-3 w-3" />
                                  ) : (
                                    <Monitor className="h-3 w-3" />
                                  )}
                                  {v.deviceType}
                                </span>
                                <p className="mt-1 truncate text-[11px] text-[#5F6C72]">
                                  {v.areaName || 'Unknown'} • {v.lastPath}
                                </p>
                              </td>
                              <td
                                className={`px-4 py-3 text-center font-extrabold ${
                                  visitStep === 'day'
                                    ? 'bg-[#EAF2EC]/50 text-[#2D5A3D]'
                                    : 'text-[#1F2933]'
                                }`}
                              >
                                {v.dayCount}
                              </td>
                              <td
                                className={`px-4 py-3 text-center font-extrabold ${
                                  visitStep === 'week'
                                    ? 'bg-[#EAF2EC]/50 text-[#2D5A3D]'
                                    : 'text-[#1F2933]'
                                }`}
                              >
                                {v.weekCount}
                              </td>
                              <td
                                className={`px-4 py-3 text-center font-extrabold ${
                                  visitStep === 'month'
                                    ? 'bg-[#EAF2EC]/50 text-[#2D5A3D]'
                                    : 'text-[#1F2933]'
                                }`}
                              >
                                {v.monthCount}
                              </td>
                              <td
                                className={`px-4 py-3 text-center font-extrabold ${
                                  visitStep === 'year'
                                    ? 'bg-[#EAF2EC]/50 text-[#2D5A3D]'
                                    : 'text-[#1F2933]'
                                }`}
                              >
                                {v.yearCount}
                              </td>
                              <td className="px-4 py-3 text-center font-extrabold text-[#2D5A3D]">
                                {v.totalCount}
                              </td>
                              <td className="px-4 py-3 text-[11px] text-[#5F6C72]">
                                {formatShortDate(v.lastVisitedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs font-medium text-[#6B767B]">
                      No visitor activity recorded yet. Open the homepage in a tab to record your first tracked visit.
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {pendingDelete && (
        <OtpVerificationModal
          title="Admin Delete Verification"
          description={`Confirm OTP to permanently delete "${pendingDelete.breedName}" from ${dbEngine}.`}
          phone={pendingDelete.phone || userProfile?.phone || '6305784457'}
          confirmLabel="Verify & Delete"
          confirmTone="danger"
          onVerified={async (otp) => {
            await onDeleteListing(pendingDelete.id, otp);
            setPendingDelete(null);
            loadDashboard();
          }}
          onClose={() => setPendingDelete(null)}
        />
      )}
    </>
  );
}
