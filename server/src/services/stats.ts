import { prisma } from '../db';
import { mapOrder, mapProduct, productInclude, toApiStatus } from '../lib/mappers';
import type { DashboardStats } from '../../../shared/types';

const COUNTED = { notIn: ['Cancelled', 'PendingPayment', 'Refunded', 'Returned'] as ('Cancelled' | 'PendingPayment' | 'Refunded' | 'Returned')[] };

export async function dashboardStats(days: number): Promise<DashboardStats> {
  const now = new Date();
  const from = new Date(now.getTime() - days * 864e5);
  const prevFrom = new Date(from.getTime() - days * 864e5);

  const [cur, prev, customers, products, pendingOrders, lowStockRows, recent, daily, topItems, statusRows, catRows] = await Promise.all([
    prisma.order.aggregate({ where: { createdAt: { gte: from }, status: COUNTED }, _sum: { total: true }, _count: true }),
    prisma.order.aggregate({ where: { createdAt: { gte: prevFrom, lt: from }, status: COUNTED }, _sum: { total: true } }),
    prisma.user.count({ where: { role: 'customer' } }),
    prisma.product.count(),
    prisma.order.count({ where: { status: { in: ['OrderPlaced', 'Confirmed', 'Processing'] } } }),
    prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "Product" WHERE stock <= "lowStockThreshold" ORDER BY stock ASC LIMIT 20`,
    prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: { items: true, events: true, scans: true } }),
    prisma.$queryRaw<{ day: Date; revenue: bigint | null; orders: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS day,
             SUM(CASE WHEN status NOT IN ('Cancelled','Pending Payment','Refunded','Returned') THEN total ELSE 0 END) AS revenue,
             COUNT(*) AS orders
      FROM "Order" WHERE "createdAt" >= ${from} GROUP BY 1 ORDER BY 1`,
    prisma.orderItem.groupBy({ by: ['productId'], where: { order: { createdAt: { gte: from }, status: COUNTED } }, _sum: { qty: true, lineTotal: true }, orderBy: { _sum: { lineTotal: 'desc' } }, take: 5 }),
    prisma.order.groupBy({ by: ['status'], where: { createdAt: { gte: from } }, _count: true }),
    prisma.$queryRaw<{ name: string; revenue: bigint }[]>`
      SELECT c.name, SUM(oi."lineTotal") AS revenue
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId" JOIN "Product" p ON p.id = oi."productId" JOIN "Category" c ON c.id = p."categoryId"
      WHERE o."createdAt" >= ${from} AND o.status NOT IN ('Cancelled','Pending Payment','Refunded','Returned')
      GROUP BY c.name ORDER BY revenue DESC`,
  ]);

  const lowStock = await prisma.product.findMany({ where: { id: { in: lowStockRows.map((r) => r.id) } }, include: productInclude, orderBy: { stock: 'asc' } });
  const topProducts = await prisma.product.findMany({ where: { id: { in: topItems.map((t) => t.productId) } }, include: productInclude });
  const byDay = new Map(daily.map((d) => [d.day.toISOString().slice(0, 10), d]));
  const series: DashboardStats['daily'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(now.getTime() - i * 864e5).toISOString().slice(0, 10);
    const d = byDay.get(key);
    series.push({ date: key, revenue: Number(d?.revenue ?? 0), orders: Number(d?.orders ?? 0) });
  }
  const revenue = cur._sum.total ?? 0;
  const prevRevenue = prev._sum.total ?? 0;
  return {
    revenue,
    orders: series.reduce((n, d) => n + d.orders, 0),
    customers,
    products,
    averageOrderValue: cur._count ? Math.round(revenue / cur._count) : 0,
    pendingOrders,
    lowStock: lowStock.map(mapProduct),
    recentOrders: recent.map(mapOrder),
    topProducts: topItems
      .map((t) => ({ product: topProducts.find((p) => p.id === t.productId), units: t._sum.qty ?? 0, revenue: t._sum.lineTotal ?? 0 }))
      .filter((t) => t.product)
      .map((t) => ({ ...t, product: mapProduct(t.product!) })),
    daily: series,
    statusCounts: statusRows.map((s) => ({ status: toApiStatus(s.status), count: s._count })),
    categorySales: catRows.map((c) => ({ name: c.name, revenue: Number(c.revenue) })),
    revenueChangePct: prevRevenue ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : null,
  };
}
