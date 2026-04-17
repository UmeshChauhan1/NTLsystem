import Link from 'next/link';
import { NotificationType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const typeTone: Record<NotificationType, string> = {
  EMAIL: 'bg-sky-100 text-sky-700',
  WHATSAPP: 'bg-emerald-100 text-emerald-700',
  SMS: 'bg-violet-100 text-violet-700',
  SYSTEM: 'bg-amber-100 text-amber-700',
};

export default async function NotificationsPage() {
  try {
    const [notifications, unread, total] = await Promise.all([
      prisma.notification.findMany({
        include: {
          user: { select: { name: true, email: true } },
          alert: {
            select: {
              id: true,
              severity: true,
              status: true,
              region: { select: { name: true } },
            },
          },
        },
        orderBy: { sentAt: 'desc' },
        take: 60,
      }),
      prisma.notification.count({ where: { isRead: false } }),
      prisma.notification.count(),
    ]);

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 md:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">NTL Operations</p>
              <h1 className="text-3xl font-extrabold" style={{ fontFamily: '"Space Grotesk", "Segoe UI", sans-serif' }}>
                Notification Queue
              </h1>
            </div>
            <Link href="/" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">
              Back to Dashboard
            </Link>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-slate-500">Total</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{total}</p>
            </article>
            <article className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-red-700">Unread</p>
              <p className="mt-1 text-2xl font-bold text-red-900">{unread}</p>
            </article>
            <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
              <p className="text-xs uppercase tracking-[0.1em] text-emerald-700">Read</p>
              <p className="mt-1 text-2xl font-bold text-emerald-900">{Math.max(total - unread, 0)}</p>
            </article>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <table className="min-w-full border-separate border-spacing-y-2">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.12em] text-slate-500">
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Message</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Alert</th>
                  <th className="px-3 py-2">Region</th>
                  <th className="px-3 py-2">Read</th>
                  <th className="px-3 py-2">Sent</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map((notification) => (
                  <tr key={notification.id} className="bg-slate-50 text-sm text-slate-700">
                    <td className="rounded-l-xl px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${typeTone[notification.type]}`}>
                        {notification.type}
                      </span>
                    </td>
                    <td className="max-w-md px-3 py-3">{notification.message}</td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-slate-900">{notification.user.name}</p>
                      <p className="text-xs text-slate-500">{notification.user.email}</p>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-900">{notification.alert.id.slice(-8).toUpperCase()}</td>
                    <td className="px-3 py-3">{notification.alert.region.name}</td>
                    <td className="px-3 py-3">{notification.isRead ? 'Yes' : 'No'}</td>
                    <td className="rounded-r-xl px-3 py-3">{notification.sentAt.toLocaleString('en-IN')}</td>
                  </tr>
                ))}

                {notifications.length === 0 && (
                  <tr className="text-sm text-slate-500">
                    <td colSpan={7} className="px-3 py-6 text-center">No notifications found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    );
  } catch (error) {
    console.error('Notifications page load error:', error);

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="mx-auto max-w-3xl px-4 py-10 md:px-8">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
            <h1 className="text-xl font-bold">Unable to load notifications</h1>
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
