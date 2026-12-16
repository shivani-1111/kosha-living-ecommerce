/**
 * Image storage. Uses any S3-compatible bucket (AWS S3, Cloudflare R2,
 * Supabase Storage's S3 endpoint) when configured; otherwise writes to
 * ./uploads and serves it from /uploads for local development.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { env, s3Enabled } from '../env';
import { badRequest } from '../lib/http';

const s3 = s3Enabled
  ? new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: !!env.S3_ENDPOINT,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
    })
  : null;

export const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Validates the bytes (not just the declared type), strips metadata, resizes
 * to a sensible maximum and re-encodes as WebP before storing.
 */
export async function storeImage(file: { buffer: Buffer; mimetype: string }, folder: 'products' | 'reviews' | 'banners', maxSize = 1600): Promise<string> {
  if (!ALLOWED.has(file.mimetype)) throw badRequest('Please upload a JPG, PNG or WebP image.');
  let out: Buffer;
  try {
    out = await sharp(file.buffer).rotate().resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    throw badRequest('That file could not be read as an image.');
  }
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.webp`;

  if (s3) {
    await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: out, ContentType: 'image/webp', CacheControl: 'public, max-age=31536000, immutable' }));
    const base = env.S3_PUBLIC_BASE_URL ?? `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`;
    return `${base.replace(/\/$/, '')}/${key}`;
  }
  const dest = path.join(LOCAL_UPLOAD_DIR, key);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, out);
  return `${env.NODE_ENV === 'production' ? '' : `http://localhost:${env.PORT}`}/uploads/${key}`;
}
