import Link from 'next/link';
import { AlertStatus, RegionStatus, Severity } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

type DashboardData = {
  activeAlertsCount: number;
  highRiskFeeders: number;
  inspectionsClosed: number;
  revenueRecoveryEstimate: number;
  unreadNotifications: number;
  regionalRisk: Array<{ name: string; score: number }>;
  priorityAlerts: Array<{
    id: string;
    region: string;
    reason: string;
    severity: string;
  }>;
  detectionQueue: number;
  fieldQueue: number;
  closureQueue: number;
  updatedAtLabel: string;
};

const activeStatuses: AlertStatus[] = [
  AlertStatus.PENDING,
  AlertStatus.INVESTIGATING,
  AlertStatus.DISPATCHED
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function toDisplaySeverity(severity: Severity) {
  return severity.charAt(0) + severity.slice(1).toLowerCase();
}

function computeRiskScore(input: {
  status: RegionStatus;
  lossPercent: number;
  activeAlerts: number;
}) {
  const statusWeight =
    input.status === RegionStatus.THEFT
      ? 30
      : input.status === RegionStatus.SUSPICIOUS
        ? 15
        : 0;

  const lossWeight = Math.min(input.lossPercent, 100) * 0.55;
  const alertWeight = Math.min(input.activeAlerts * 9, 25);

  return Math.min(100, Math.round(statusWeight + lossWeight + alertWeight));
}

async function getDashboardData(): Promise<DashboardData> {
  const [
    activeAlertsCount,
    highRiskFeeders,
    inspectionsClosed,
    lossRecovery,
    unreadNotifications,
    detectionQueue,
    fieldQueue,
    closureQueue,
    regions,
    alerts,
    latestReading,
  ] = await Promise.all([
    prisma.alert.count({
      where: { status: { in: activeStatuses } },
    }),
    prisma.alert.count({
      where: {
        status: { in: activeStatuses },
        severity: { in: [Severity.HIGH, Severity.CRITICAL] },
      },
    }),
    prisma.alert.count({
      where: { status: AlertStatus.RESOLVED },
    }),
    prisma.alert.aggregate({
      where: { status: AlertStatus.RESOLVED },
      _sum: { lossPercentage: true },
    }),
    prisma.notification.count({
      where: { isRead: false },
    }),
    prisma.alert.count({
      where: { status: AlertStatus.PENDING },
    }),
    prisma.alert.count({
      where: { status: { in: [AlertStatus.INVESTIGATING, AlertStatus.DISPATCHED] } },
    }),
    prisma.alert.count({
      where: { status: AlertStatus.RESOLVED },
    }),
    prisma.region.findMany({
      include: {
        meterReadings: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
        alerts: {
          where: { status: { in: activeStatuses } },
          select: { id: true },
        },
      },
      orderBy: { name: 'asc' },
      take: 8,
    }),
    prisma.alert.findMany({
      where: { status: { in: activeStatuses } },
      include: {
        region: { select: { name: true } },
      },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
      take: 6,
    }),
    prisma.meterReading.findFirst({
      orderBy: { timestamp: 'desc' },
      select: { timestamp: true },
    }),
  ]);

  const regionalRisk = regions
    .map((region) => ({
      name: region.name,
      score: computeRiskScore({
        status: region.status,
        lossPercent: region.meterReadings[0]?.lossPercent || 0,
        activeAlerts: region.alerts.length,
      }),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const priorityAlerts = alerts.map((alert) => ({
    id: alert.id.slice(-8).toUpperCase(),
    region: alert.region.name,
    reason: alert.description,
    severity: toDisplaySeverity(alert.severity),
  }));

  const weightedRecovery = (lossRecovery._sum.lossPercentage || 0) * 1200;
  const updatedAtLabel = latestReading?.timestamp
    ? latestReading.timestamp.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'No readings yet';

  return {
    activeAlertsCount,
    highRiskFeeders,
    inspectionsClosed,
    revenueRecoveryEstimate: weightedRecovery,
    unreadNotifications,
    regionalRisk,
    priorityAlerts,
    detectionQueue,
    fieldQueue,
    closureQueue,
    updatedAtLabel,
  };
}

export default async function HomePage() {
  let data: DashboardData;
  let hasDataError = false;

  try {
    data = await getDashboardData();
  } catch (error) {
    console.error('Dashboard load error:', error);
    hasDataError = true;
    data = {
      activeAlertsCount: 0,
      highRiskFeeders: 0,
      inspectionsClosed: 0,
      revenueRecoveryEstimate: 0,
      unreadNotifications: 0,
      regionalRisk: [],
      priorityAlerts: [],
      detectionQueue: 0,
      fieldQueue: 0,
      closureQueue: 0,
      updatedAtLabel: 'Data unavailable',
    };
  }

  const kpiCards = [
    {
      label: 'Active NTL Alerts',
      value: data.activeAlertsCount.toString(),
      trend: `${data.unreadNotifications} unread notifications`,
      color: 'text-red-700',
      tone: 'bg-red-50 border-red-200'
    },
    {
      label: 'High-Risk Feeders',
      value: data.highRiskFeeders.toString(),
      trend: 'High or critical active alerts',
      color: 'text-orange-700',
      tone: 'bg-orange-50 border-orange-200'
    },
    {
      label: 'Inspections Closed',
      value: data.inspectionsClosed.toString(),
      trend: 'Resolved alert records',
      color: 'text-emerald-700',
      tone: 'bg-emerald-50 border-emerald-200'
    },
    {
      label: 'Revenue Recovery',
      value: `Rs ${formatCurrency(data.revenueRecoveryEstimate)}`,
      trend: 'Estimated from resolved loss percentages',
      color: 'text-sky-700',
      tone: 'bg-sky-50 border-sky-200'
    }
  ];

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_12%_18%,#d7f0ff_0,#f2f8ff_25%,#f9fafb_55%,#fefce8_100%)] text-slate-900">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 md:px-8 lg:px-10">
        {hasDataError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            Live dashboard data is temporarily unavailable. Check database connectivity.
          </div>
        )}

        <div className="mb-8 rounded-3xl border border-sky-200 bg-white/85 p-6 shadow-lg shadow-sky-100 backdrop-blur md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl space-y-4">
              <p className="inline-flex items-center rounded-full bg-sky-100 px-4 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-800">
                NTL Command Center
              </p>
              <h1 className="text-3xl font-extrabold leading-tight text-slate-900 md:text-5xl" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                Electricity Theft Monitoring Dashboard
              </h1>
              <p className="max-w-2xl text-sm text-slate-600 md:text-base">
                Unified view for non-technical loss detection, regional prioritization, and enforcement tracking.
                Use this page as the operational landing area for the NTL system.
              </p>
            </div>

            <div className="w-full max-w-xs space-y-3 rounded-2xl border border-slate-200 bg-slate-900 p-4 text-slate-100">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Control Actions</p>
              <Link href="/alerts" className="block rounded-lg bg-red-500 px-3 py-2 text-center text-sm font-semibold hover:bg-red-400">
                Open Alerts Console
              </Link>
              <Link href="/regions" className="block rounded-lg bg-sky-500 px-3 py-2 text-center text-sm font-semibold hover:bg-sky-400">
                Open Region Performance
              </Link>
              <Link href="/notifications" className="block rounded-lg bg-emerald-500 px-3 py-2 text-center text-sm font-semibold hover:bg-emerald-400">
                Open Notification Queue
              </Link>
            </div>
          </div>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => (
            <article key={card.label} className={`rounded-2xl border p-5 shadow-sm ${card.tone}`}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{card.label}</p>
              <p className={`mt-3 text-3xl font-extrabold ${card.color}`} style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                {card.value}
              </p>
              <p className="mt-2 text-sm text-slate-600">{card.trend}</p>
            </article>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm lg:col-span-2">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                Regional NTL Risk Snapshot
              </h2>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">Updated {data.updatedAtLabel}</span>
            </div>

            <div className="space-y-4">
              {data.regionalRisk.map((region) => (
                <div key={region.name} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{region.name}</span>
                    <span className="font-semibold text-slate-900">Risk {region.score}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500"
                      style={{ width: `${region.score}%` }}
                    />
                  </div>
                </div>
              ))}

              {data.regionalRisk.length === 0 && (
                <p className="text-sm text-slate-500">No regional readings available yet.</p>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-bold text-slate-900" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
              Workflow Queue
            </h2>
            <div className="space-y-4">
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">Detection</p>
                <p className="mt-1 text-2xl font-bold text-sky-900">{data.detectionQueue}</p>
                <p className="text-sm text-sky-700">Cases waiting for analyst verification</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700">Field Action</p>
                <p className="mt-1 text-2xl font-bold text-amber-900">{data.fieldQueue}</p>
                <p className="text-sm text-amber-700">Inspections assigned to teams</p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">Closure</p>
                <p className="mt-1 text-2xl font-bold text-emerald-900">{data.closureQueue}</p>
                <p className="text-sm text-emerald-700">Cases ready for billing recovery</p>
              </div>
            </div>
          </section>
        </div>

        <section className="mt-6 rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
              Priority Alerts
            </h2>
            <Link href="/alerts" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              View All Alerts
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-y-2">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500">
                  <th className="px-3 py-2">Alert ID</th>
                  <th className="px-3 py-2">Region</th>
                  <th className="px-3 py-2">Trigger</th>
                  <th className="px-3 py-2">Severity</th>
                </tr>
              </thead>
              <tbody>
                {data.priorityAlerts.map((alert) => (
                  <tr key={alert.id} className="rounded-xl bg-slate-50 text-sm text-slate-700">
                    <td className="rounded-l-xl px-3 py-3 font-semibold text-slate-900">{alert.id}</td>
                    <td className="px-3 py-3">{alert.region}</td>
                    <td className="px-3 py-3">{alert.reason}</td>
                    <td className="rounded-r-xl px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${
                          alert.severity === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : alert.severity === 'High'
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {alert.severity}
                      </span>
                    </td>
                  </tr>
                ))}

                {data.priorityAlerts.length === 0 && (
                  <tr className="text-sm text-slate-500">
                    <td className="px-3 py-4" colSpan={4}>No active alerts available.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </section>
    </main>
  );
}
