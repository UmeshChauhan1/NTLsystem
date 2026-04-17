import Link from 'next/link';
import { RegionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const statusTone: Record<RegionStatus, string> = {
  NORMAL: 'bg-emerald-100 text-emerald-700',
  SUSPICIOUS: 'bg-amber-100 text-amber-700',
  THEFT: 'bg-red-100 text-red-700',
};

function toDisplay(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function riskFromLoss(lossPercent: number, status: RegionStatus) {
  const statusWeight = status === RegionStatus.THEFT ? 30 : status === RegionStatus.SUSPICIOUS ? 15 : 0;
  return Math.min(100, Math.round(statusWeight + Math.min(lossPercent, 100) * 0.7));
}

export default async function RegionsPage() {
  try {
    const regions = await prisma.region.findMany({
      include: {
        meterReadings: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
        alerts: {
          where: {
            status: {
              in: ['PENDING', 'INVESTIGATING', 'DISPATCHED'],
            },
          },
          select: { id: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    const stats = {
      total: regions.length,
      normal: regions.filter((r) => r.status === RegionStatus.NORMAL).length,
      suspicious: regions.filter((r) => r.status === RegionStatus.SUSPICIOUS).length,
      theft: regions.filter((r) => r.status === RegionStatus.THEFT).length,
    };

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 md:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">NTL Operations</p>
              <h1 className="text-3xl font-extrabold" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                Region Performance
              </h1>
            </div>
            <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              Back to Dashboard
            </Link>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-slate-500">Total Regions</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
            </article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-emerald-700">Normal</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">{stats.normal}</p>
            </article>
            <article className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-amber-700">Suspicious</p>
              <p className="mt-1 text-2xl font-bold text-amber-900">{stats.suspicious}</p>
            </article>
            <article className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-red-700">Theft</p>
              <p className="mt-1 text-2xl font-bold text-red-900">{stats.theft}</p>
            </article>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <table className="min-w-full border-separate border-spacing-y-2">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500">
                  <th className="px-3 py-2">Region</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Expected Load</th>
                  <th className="px-3 py-2">Current Load</th>
                  <th className="px-3 py-2">Latest Loss %</th>
                  <th className="px-3 py-2">Risk</th>
                  <th className="px-3 py-2">Active Alerts</th>
                </tr>
              </thead>
              <tbody>
                {regions.map((region) => {
                  const loss = region.meterReadings[0]?.lossPercent || 0;
                  const risk = riskFromLoss(loss, region.status);

                  return (
                    <tr key={region.id} className="bg-slate-50 text-sm text-slate-700">
                      <td className="rounded-l-xl px-3 py-3 font-semibold text-slate-900">{region.name}</td>
                      <td className="px-3 py-3">{region.code}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusTone[region.status]}`}>
                          {toDisplay(region.status)}
                        </span>
                      </td>
                      <td className="px-3 py-3">{region.expectedLoad.toFixed(2)} kWh</td>
                      <td className="px-3 py-3">{region.currentLoad.toFixed(2)} kWh</td>
                      <td className="px-3 py-3">{loss.toFixed(2)}</td>
                      <td className="px-3 py-3">
                        <div className="w-28">
                          <div className="mb-1 text-xs font-semibold text-slate-600">{risk}%</div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500"
                              style={{ width: `${risk}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="rounded-r-xl px-3 py-3">{region.alerts.length}</td>
                    </tr>
                  );
                })}

                {regions.length === 0 && (
                  <tr className="text-sm text-slate-500">
                    <td colSpan={8} className="px-3 py-6 text-center">No regions found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    );
  } catch (error) {
    console.error('Regions page load error:', error);

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-3xl px-4 py-10 md:px-8">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
            <h1 className="text-xl font-bold">Unable to load regions</h1>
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
