import { Router } from 'express';
import { prisma } from '../db';
import { ah, HttpError, parse } from '../lib/http';
import { hashPassword, requireUser, startSession, verifyPassword } from '../lib/auth';
import { addressSchema, cartSchema, changePasswordSchema, profileSchema } from '../lib/schemas';
import { mapUser } from '../lib/mappers';
import { z } from 'zod';

export const accountRouter = Router();
accountRouter.use(['/account', '/cart', '/wishlist'], requireUser);

const me = (id: string) => prisma.user.findUniqueOrThrow({ where: { id }, include: { addresses: true } }).then(mapUser);

accountRouter.patch('/account/profile', ah(async (req, res) => {
  const b = parse(profileSchema, req.body);
  await prisma.user.update({ where: { id: req.user!.id }, data: { name: b.name, phone: b.phone ?? null } });
  res.json(await me(req.user!.id));
}));

accountRouter.post('/account/password', ah(async (req, res) => {
  const b = parse(changePasswordSchema, req.body);
  if (!(await verifyPassword(b.current, req.user!.passwordHash))) throw new HttpError(400, 'Your current password is incorrect.', { current: 'Incorrect password' });
  // Bumping tokenVersion signs out every other device; re-issue this one.
  const u = await prisma.user.update({ where: { id: req.user!.id }, data: { passwordHash: await hashPassword(b.next), tokenVersion: { increment: 1 } } });
  startSession(res, u, true);
  res.status(204).end();
}));

async function saveAddress(userId: string, body: unknown, id?: string) {
  const a = parse(addressSchema, body);
  const count = await prisma.address.count({ where: { userId } });
  const makeDefault = a.isDefault || count === 0 || (count === 1 && !!id);
  await prisma.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    const data = { label: a.label, name: a.name, phone: a.phone, line1: a.line1, line2: a.line2 ?? null, city: a.city, state: a.state, pincode: a.pincode, isDefault: makeDefault };
    if (id) {
      const ok = await tx.address.updateMany({ where: { id, userId }, data });
      if (!ok.count) throw new HttpError(404, 'Address not found');
    } else await tx.address.create({ data: { ...data, userId } });
  });
}

accountRouter.post('/account/addresses', ah(async (req, res) => {
  await saveAddress(req.user!.id, req.body);
  res.json(await me(req.user!.id));
}));
accountRouter.put('/account/addresses/:id', ah(async (req, res) => {
  await saveAddress(req.user!.id, req.body, req.params.id);
  res.json(await me(req.user!.id));
}));
accountRouter.delete('/account/addresses/:id', ah(async (req, res) => {
  const userId = req.user!.id;
  await prisma.address.deleteMany({ where: { id: req.params.id, userId } });
  const first = await prisma.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
  if (first && !(await prisma.address.count({ where: { userId, isDefault: true } }))) await prisma.address.update({ where: { id: first.id }, data: { isDefault: true } });
  res.json(await me(userId));
}));

// ---- Cart & wishlist (account-synced) ----
accountRouter.get('/cart', ah(async (req, res) => {
  const items = await prisma.cartItem.findMany({ where: { userId: req.user!.id }, orderBy: { updatedAt: 'asc' } });
  res.json(items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })));
}));

accountRouter.put('/cart', ah(async (req, res) => {
  const { lines } = parse(cartSchema, req.body);
  const userId = req.user!.id;
  const valid = new Set((await prisma.product.findMany({ where: { id: { in: lines.map((l) => l.productId) } }, select: { id: true } })).map((p) => p.id));
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { userId } }),
    prisma.cartItem.createMany({ data: lines.filter((l) => valid.has(l.productId)).map((l) => ({ userId, productId: l.productId, variantId: l.variantId ?? null, qty: l.qty })), skipDuplicates: true }),
  ]);
  res.status(204).end();
}));

accountRouter.get('/wishlist', ah(async (req, res) => {
  const items = await prisma.wishlistItem.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'asc' } });
  res.json(items.map((i) => i.productId));
}));

accountRouter.put('/wishlist', ah(async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.string()).max(200) }), req.body);
  const userId = req.user!.id;
  const valid = (await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((p) => p.id);
  await prisma.$transaction([prisma.wishlistItem.deleteMany({ where: { userId } }), prisma.wishlistItem.createMany({ data: valid.map((productId) => ({ userId, productId })) })]);
  res.status(204).end();
}));
