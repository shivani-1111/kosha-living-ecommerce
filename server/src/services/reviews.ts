import { prisma } from '../db';

/** Keeps the denormalised rating and review count in step with approved reviews. */
export async function recomputeRating(productId: string) {
  const agg = await prisma.review.aggregate({ where: { productId, status: 'approved' }, _avg: { rating: true }, _count: true });
  await prisma.product.update({
    where: { id: productId },
    data: { rating: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0, reviewCount: agg._count },
  });
}
