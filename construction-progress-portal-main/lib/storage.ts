import 'server-only';
import { promises as fs, createReadStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

/**
 * Media storage. Local disk by default (./storage, git-ignored).
 * Set STORAGE_DRIVER=s3 plus S3_BUCKET / S3_REGION (and S3_ENDPOINT for Cloudflare R2,
 * S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY) to use S3 or R2. Objects are never public:
 * every read goes through /api/media/[id], which checks who is asking.
 */
export interface StoredObject { body: Readable; size: number; }

const driver = () => process.env.STORAGE_DRIVER ?? 'local';
const root = () => path.resolve(process.env.STORAGE_DIR ?? './storage');

let s3: S3Client | null = null;
function client() {
  s3 ??= new S3Client({
    region: process.env.S3_REGION ?? 'auto',
    endpoint: process.env.S3_ENDPOINT || undefined,
   forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: process.env.S3_ACCESS_KEY_ID
      ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '' }
      : undefined,
  });
  return s3;
}
const bucket = () => {
  const b = process.env.S3_BUCKET;
  if (!b) throw new Error('S3_BUCKET is required when STORAGE_DRIVER=s3');
  return b;
};

function localPath(key: string) {
  const p = path.resolve(root(), key);
  if (!p.startsWith(root() + path.sep)) throw new Error('Invalid storage key');
  return p;
}

export async function putObject(key: string, data: Buffer, contentType: string) {
  if (driver() === 's3') {
    await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: data, ContentType: contentType }));
    return;
  }
  const p = localPath(key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, data);
}

/** Read an object, optionally a byte range (inclusive) for video seeking. */
export async function getObject(key: string, range?: { start: number; end: number }): Promise<StoredObject & { total: number }> {
  if (driver() === 's3') {
    const r = await client().send(new GetObjectCommand({
      Bucket: bucket(), Key: key, Range: range ? `bytes=${range.start}-${range.end}` : undefined,
    }));
    const total = range && r.ContentRange ? Number(r.ContentRange.split('/')[1]) : Number(r.ContentLength ?? 0);
    return { body: r.Body as Readable, size: Number(r.ContentLength ?? 0), total };
  }
  const p = localPath(key);
  const { size } = await fs.stat(p);
  const end = range ? Math.min(range.end, size - 1) : size - 1;
  const start = range?.start ?? 0;
  return { body: createReadStream(p, { start, end }), size: end - start + 1, total: size };
}

export async function deleteObject(key: string) {
  try {
    if (driver() === 's3') await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
    else await fs.rm(localPath(key), { force: true });
  } catch { /* best effort */ }
}
