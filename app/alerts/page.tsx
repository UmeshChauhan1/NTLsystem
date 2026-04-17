import Link from 'next/link';
import { AlertStatus, Severity } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const activeStatuses: AlertStatus[] = [
  AlertStatus.PENDING,
  AlertStatus.INVESTIGATING,
  AlertStatus.DISPATCHED,
];

const severityTone: Record<Severity, string> = {
  LOW: 'bg-emerald-100 text-emerald-700',
  MEDIUM: 'bg-amber-100 text-amber-700',
  HIGH: 'bg-orange-100 text-orange-700',
  CRITICAL: 'bg-red-100 text-red-700',
};

const statusTone: Record<AlertStatus, string> = {
  PENDING: 'bg-sky-100 text-sky-700',
  INVESTIGATING: 'bg-indigo-100 text-indigo-700',
  DISPATCHED: 'bg-violet-100 text-violet-700',
  RESOLVED: 'bg-emerald-100 text-emerald-700',
  DISMISSED: 'bg-slate-200 text-slate-700',
};

function toDisplay(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

export default async function AlertsPage() {
  try {
    const [alerts, total, active, resolved, critical] = await Promise.all([
      prisma.alert.findMany({
        include: {
          region: { select: { name: true } },
          assignedTo: { select: { name: true } },
        },
        orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        take: 50,
      }),
      prisma.alert.count(),
      prisma.alert.count({ where: { status: { in: activeStatuses } } }),
      prisma.alert.count({ where: { status: AlertStatus.RESOLVED } }),
      prisma.alert.count({ where: { severity: Severity.CRITICAL, status: { in: activeStatuses } } }),
    ]);

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 md:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">NTL Operations</p>
              <h1 className="text-3xl font-extrabold" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                Alerts Console
              </h1>
            </div>
            <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              Back to Dashboard
            </Link>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-slate-500">Total</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{total}</p>
            </article>
            <article className="rounded-2xl border border-sky-200 bg-sky-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-sky-700">Active</p>
              <p className="mt-1 text-2xl font-bold text-sky-900">{active}</p>
            </article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-emerald-700">Resolved</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">{resolved}</p>
            </article>
            <article className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-red-700">Critical Active</p>
              <p className="mt-1 text-2xl font-bold text-red-900">{critical}</p>
            </article>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <table className="min-w-full border-separate border-spacing-y-2">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500">
                  <th className="px-3 py-2">Alert</th>
                  <th className="px-3 py-2">Region</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Loss %</th>
                  <th className="px-3 py-2">Severity</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Assigned</th>
                  <th className="px-3 py-2">Created</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((alert) => (
                  <tr key={alert.id} className="bg-slate-50 text-sm text-slate-700">
                    <td className="rounded-l-xl px-3 py-3 font-semibold text-slate-900">{alert.id.slice(-8).toUpperCase()}</td>
                    <td className="px-3 py-3">{alert.region.name}</td>
                    <td className="max-w-md px-3 py-3">{alert.description}</td>
                    <td className="px-3 py-3">{alert.lossPercentage.toFixed(2)}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${severityTone[alert.severity]}`}>
                        {toDisplay(alert.severity)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusTone[alert.status]}`}>
                        {toDisplay(alert.status)}
                      </span>
                    </td>
                    <td className="px-3 py-3">{alert.assignedTo?.name || 'Unassigned'}</td>
                    <td className="rounded-r-xl px-3 py-3">{alert.createdAt.toLocaleString('en-IN')}</td>
                  </tr>
                ))}

                {alerts.length === 0 && (
                  <tr className="text-sm text-slate-500">
                    <td colSpan={8} className="px-3 py-6 text-center">No alerts found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    );
  } catch (error) {
    console.error('Alerts page load error:', error);

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-3xl px-4 py-10 md:px-8">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
            <h1 className="text-xl font-bold">Unable to load alerts</h1>
            <p className="mt-2 text-sm">Please verify database connectivity and try again.</p>
            <Link href="/" className="mt-4 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              Back to Dashboard
            </Link>
          </div>
        </section>
      </main>
    );
  }
}
