import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  API_ROUTES, JOURNEY_PHOTO_LIMITS, JOURNEY_STAGES, JourneyAdvanceSchema,
  JourneyCreateSchema, JourneyStageSchema, JourneyUpdateSchema, type JourneyPhoto,
} from '@baybridge/shared';
import { appConfig } from '../core/config.js';
import { db } from '../core/db.js';
import { JourneyError, journeyStore, readPhotos } from '../core/journey-store.js';
import { readSession } from './auth.js';

export const journeyRoutes = new Hono();
const base = API_ROUTES.PET_JOURNEYS;
// Never served by serveStatic: metadata and bytes are accessed only through owner-filtered routes.
const photoRoot = resolve(dirname(resolve(process.cwd(), appConfig.SQLITE_PATH)), 'journey-photos');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ownerLocks = new Map<string, Promise<void>>();
async function serialize<T>(owner: string, run: () => Promise<T>): Promise<T> {
  const previous = ownerLocks.get(owner) ?? Promise.resolve();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  ownerLocks.set(owner, pending);
  await previous;
  try { return await run(); }
  finally { release(); if (ownerLocks.get(owner) === pending) ownerLocks.delete(owner); }
}
function mimeOf(bytes: Buffer): JourneyPhoto['mimeType'] | null {
  if (bytes.length >= 12 && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) && bytes.subarray(-2).equals(Buffer.from([0xff, 0xd9]))) return 'image/jpeg';
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && bytes.subarray(12, 16).toString() === 'IHDR' && bytes.subarray(-8, -4).toString() === 'IEND') return 'image/png';
  if (bytes.length >= 20 && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.subarray(12, 16).toString()) && bytes.readUInt32LE(4) + 8 === bytes.length) return 'image/webp';
  return null;
}
function imageSize(bytes: Buffer, type: JourneyPhoto['mimeType']): [number, number] | null {
  if (type === 'image/png') return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  if (type === 'image/webp') {
    for (let at = 12; at + 8 <= bytes.length;) {
      const chunk = bytes.subarray(at, at + 4).toString();
      const length = bytes.readUInt32LE(at + 4); const start = at + 8;
      if (start + length > bytes.length) return null;
      if (chunk === 'VP8X' && length >= 10) return [bytes.readUIntLE(start + 4, 3) + 1, bytes.readUIntLE(start + 7, 3) + 1];
      if (chunk === 'VP8 ' && length >= 10 && bytes.subarray(start + 3, start + 6).equals(Buffer.from([0x9d, 0x01, 0x2a]))) return [bytes.readUInt16LE(start + 6) & 0x3fff, bytes.readUInt16LE(start + 8) & 0x3fff];
      if (chunk === 'VP8L' && length >= 5 && bytes[start] === 0x2f) {
        const bits = bytes.readUInt32LE(start + 1);
        return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
      }
      at = start + length + (length % 2);
    }
    return null;
  }
  // Read JPEG Start Of Frame dimensions without decoding untrusted image data.
  for (let at = 2; at + 4 <= bytes.length;) {
    if (bytes[at] !== 0xff) return null;
    while (bytes[at] === 0xff) at++;
    const marker = bytes[at++]!;
    if (marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (at + 2 > bytes.length) return null;
    const length = bytes.readUInt16BE(at);
    if (length < 2 || at + length > bytes.length) return null;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && length >= 8) return [bytes.readUInt16BE(at + 5), bytes.readUInt16BE(at + 3)];
    at += length;
  }
  return null;
}
const pathOf = (id: string) => {
  if (!uuid.test(id)) throw new JourneyError('NOT_FOUND', 404, '照片不存在。');
  return resolve(photoRoot, `${id}.bin`);
};
journeyRoutes.use(`${base}*`, async (c, next) => {
  c.header('Cache-Control', 'private, no-store');
  c.header('Vary', 'Cookie, Authorization, X-Workspace-Owner');
  c.header('X-Content-Type-Options', 'nosniff');
  if (!readSession(c)) return c.json({ error: 'UNAUTHORIZED', message: '游客身份已失效，请重新进入工作区。' }, 401);
  try { await next(); }
  catch (err) {
    if (err instanceof JourneyError) return c.json({ error: err.code, message: err.message }, err.status);
    throw err;
  }
});
journeyRoutes.get(base, c => c.json({ journeys: journeyStore.list(readSession(c)!.user.id) }));
journeyRoutes.post(base, bodyLimit({ maxSize: 64 * 1024 }), async c => {
  const parsed = JourneyCreateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST', message: '请核对宠物昵称与行程资料。' }, 400);
  return c.json({ journey: journeyStore.create(readSession(c)!.user.id, parsed.data.name, parsed.data.input) }, 201);
});
journeyRoutes.get(`${base}/:id`, c => {
  const journey = journeyStore.get(readSession(c)!.user.id, c.req.param('id'));
  return journey ? c.json({ journey }) : c.json({ error: 'NOT_FOUND' }, 404);
});
journeyRoutes.patch(`${base}/:id`, bodyLimit({ maxSize: 64 * 1024 }), async c => {
  const parsed = JourneyUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST', message: '资料格式错误，进度只能通过当前阶段检查更新。' }, 400);
  return c.json({ journey: journeyStore.update(readSession(c)!.user.id, c.req.param('id'), parsed.data) });
});
journeyRoutes.post(`${base}/:id/advance`, bodyLimit({ maxSize: 1024 }), async c => {
  const parsed = JourneyAdvanceSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'INVALID_REQUEST' }, 400);
  return c.json({ journey: journeyStore.advance(readSession(c)!.user.id, c.req.param('id'), parsed.data.stage, parsed.data.revision) });
});
journeyRoutes.get(`${base}/:id/photos`, c => {
  const owner = readSession(c)!.user.id;
  if (!journeyStore.get(owner, c.req.param('id'))) return c.json({ error: 'NOT_FOUND' }, 404);
  return c.json({ photos: readPhotos(owner, c.req.param('id')), limits: JOURNEY_PHOTO_LIMITS });
});
journeyRoutes.post(`${base}/:id/photos`, bodyLimit({ maxSize: JOURNEY_PHOTO_LIMITS.maxBytes + 16 * 1024, onError: c => c.json({ error: 'FILE_TOO_LARGE', message: '每张照片最大 8 MB。' }, 413) }), async c => {
  const owner = readSession(c)!.user.id;
  const journeyId = c.req.param('id');
  if (!journeyStore.get(owner, journeyId)) return c.json({ error: 'NOT_FOUND' }, 404);
  const body = await c.req.parseBody().catch(() => null);
  if (!body || !(body.file instanceof File)) return c.json({ error: 'INVALID_FILE', message: '请选择一张 JPEG、PNG 或 WebP 照片。' }, 400);
  const file = body.file;
  const stage = JourneyStageSchema.safeParse(body.stage);
  const caption = typeof body.caption === 'string' ? body.caption.trim() : '';
  if (!stage.success || caption.length > 300 || !file.size) return c.json({ error: 'INVALID_REQUEST' }, 400);
  if (file.size > JOURNEY_PHOTO_LIMITS.maxBytes) return c.json({ error: 'FILE_TOO_LARGE', message: '每张照片最大 8 MB。' }, 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const mimeType = mimeOf(bytes);
  if (!mimeType || (file.type && file.type !== mimeType)) return c.json({ error: 'UNSUPPORTED_IMAGE', message: '照片格式或文件内容不符，仅支持 JPEG、PNG、WebP；HEIC 请先转为 JPEG。' }, 415);
  const size = imageSize(bytes, mimeType);
  if (!size || size.some(value => value <= 0 || value > 12000) || size[0] * size[1] > 40_000_000) return c.json({ error: 'IMAGE_DIMENSIONS', message: '照片尺寸无效或过大，请缩小至 4000 万像素以内，长边不超过 12000 像素。' }, 415);
  return serialize(owner, async () => {
    const current = journeyStore.get(owner, journeyId);
    if (!current) return c.json({ error: 'NOT_FOUND' }, 404);
    if (JOURNEY_STAGES.indexOf(stage.data) > JOURNEY_STAGES.indexOf(current.currentStage) || (stage.data === 'quarantine' && current.quarantineStatus === 'not_required')) return c.json({ error: 'STAGE_LOCKED', message: '请在已解锁的阶段上传照片。' }, 409);
    const usage = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(byte_size), 0) AS bytes FROM journey_photos WHERE owner_id = ?').get(owner) as { n: number; bytes: number };
    const journeyUsage = db.prepare('SELECT COUNT(*) AS n FROM journey_photos WHERE owner_id = ? AND journey_id = ?').get(owner, journeyId) as { n: number };
    if (usage.n >= JOURNEY_PHOTO_LIMITS.maxPerUser || journeyUsage.n >= JOURNEY_PHOTO_LIMITS.maxPerJourney || usage.bytes + bytes.length > JOURNEY_PHOTO_LIMITS.maxUserBytes) return c.json({ error: 'PHOTO_QUOTA', message: '画册空间已满，请先删除不再需要的照片。' }, 413);
    const photo: JourneyPhoto = { id: randomUUID(), journeyId, stage: stage.data, caption, createdAt: new Date().toISOString(), mimeType, size: bytes.length };
    await mkdir(photoRoot, { recursive: true, mode: 0o700 });
    const filePath = pathOf(photo.id);
    await writeFile(filePath, bytes, { flag: 'wx', mode: 0o600 });
    try {
      db.prepare('INSERT INTO journey_photos(id, journey_id, owner_id, stage, caption, mime_type, byte_size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(photo.id, journeyId, owner, photo.stage, caption, mimeType, photo.size, photo.createdAt);
    } catch (err) { await unlink(filePath).catch(() => undefined); throw err; }
    return c.json({ photo }, 201);
  });
});
journeyRoutes.get(`${base}/:id/photos/:photoId`, async c => {
  const photo = readPhotos(readSession(c)!.user.id, c.req.param('id')).find(item => item.id === c.req.param('photoId'));
  if (!photo) return c.json({ error: 'NOT_FOUND' }, 404);
  try {
    const bytes = await readFile(pathOf(photo.id));
    c.header('Content-Type', photo.mimeType);
    c.header('Content-Disposition', `inline; filename="journey-${photo.id}.${photo.mimeType === 'image/jpeg' ? 'jpg' : photo.mimeType === 'image/png' ? 'png' : 'webp'}"`);
    c.header('Content-Security-Policy', "default-src 'none'; sandbox");
    return c.body(bytes);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return c.json({ error: 'NOT_FOUND' }, 404);
    throw err;
  }
});
journeyRoutes.delete(`${base}/:id/photos/:photoId`, async c => {
  const owner = readSession(c)!.user.id;
  return serialize(owner, async () => {
    const photo = readPhotos(owner, c.req.param('id')).find(item => item.id === c.req.param('photoId'));
    if (!photo) return c.json({ error: 'NOT_FOUND' }, 404);
    await unlink(pathOf(photo.id)).catch(err => { if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err; });
    db.prepare('DELETE FROM journey_photos WHERE owner_id = ? AND journey_id = ? AND id = ?').run(owner, photo.journeyId, photo.id);
    return c.json({ ok: true });
  });
});
