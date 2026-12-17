import type { Express } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { Actor, CoreServices } from '../../core/contracts.js';
import { MAX_FILE_BYTES } from '../media/validation.js';
import { canUseCnic, cnicRoles, userImageData } from './policy.js';

export const imageMetadata = { id: true, kind: true, mimeType: true, sizeBytes: true, updatedAt: true } as const;
const kindSchema = z.enum(['PROFILE', 'CNIC']);
export function profileImageRoutes(app: Express, core: CoreServices) {
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0, parts: 1 } }).single('file');
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, res) => { res.status(429).json({ error: 'Too many image uploads. Please wait before retrying.' }); } });
  function authorize(actor: Actor, kind: 'PROFILE' | 'CNIC') {
    if (kind === 'CNIC') core.requireRole(actor, ...cnicRoles);
  }
  app.get('/api/profile/images', async (req, res) => {
    const actor = await core.actor(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: await core.db.userImage.findMany({ where: { userId: actor.id, ...(!canUseCnic(actor.role) ? { kind: 'PROFILE' } : {}) }, select: imageMetadata }) });
  });
  app.post('/api/profile/images/:kind', async (req, _res, next) => {
    authorize(await core.actor(req), kindSchema.parse(req.params.kind)); next();
  }, limiter, upload, async (req, res) => {
    const actor = await core.actor(req); const kind = kindSchema.parse(req.params.kind); authorize(actor, kind);
    let data: ReturnType<typeof userImageData>;
    try { data = userImageData(req.file); } catch (error) { return core.fail(422, (error as Error).message); }
    const item = await core.db.$transaction(async tx => {
      const image = await tx.userImage.upsert({ where: { userId_kind: { userId: actor.id, kind } }, create: { ...data, userId: actor.id, kind }, update: data, select: imageMetadata });
      await tx.auditLog.create({ data: { actorId: actor.id, action: kind === 'CNIC' ? 'CNIC_IMAGE_UPLOADED' : 'PROFILE_IMAGE_UPLOADED', entityId: image.id } });
      return image;
    });
    res.status(201).json({ item });
  });
  // No userId is accepted: both image types can only be read by their current owner.
  app.get('/api/profile/images/:kind/content', async (req, res) => {
    const actor = await core.actor(req); const kind = kindSchema.parse(req.params.kind); authorize(actor, kind);
    const image = await core.db.userImage.findUnique({ where: { userId_kind: { userId: actor.id, kind } } });
    if (!image) return core.fail(404, 'Image not found');
    if (kind === 'CNIC') await core.audit(actor.id, 'CNIC_IMAGE_VIEWED', image.id);
    res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Content-Disposition', 'inline; filename="' + kind.toLowerCase() + (image.mimeType === 'image/png' ? '.png' : '.jpg') + '"');
    res.type(image.mimeType).send(Buffer.from(image.data));
  });
}
