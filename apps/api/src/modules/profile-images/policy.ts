import { randomUUID, createHash } from 'node:crypto';
import type { Role } from '@prisma/client';
import { inspectFile } from '../media/validation.js';

export const cnicRoles = ['SOCIETY_ADMIN', 'PROVIDER'] as const;
export const canUseCnic = (role: Role) => cnicRoles.some(allowed => allowed === role);
export function userImageData(file: Express.Multer.File | undefined) {
  if (!file?.buffer.length) throw new Error('Choose a non-empty JPEG or PNG image.');
  const inspected = inspectFile(file);
  if (!['image/jpeg', 'image/png'].includes(inspected.mime)) throw new Error('Choose a JPEG or PNG image. PDF and other file types are not accepted.');
  return { id: randomUUID(), mimeType: inspected.mime, sizeBytes: file.buffer.length,
    sha256: createHash('sha256').update(file.buffer).digest('hex'), data: new Uint8Array(file.buffer) };
}
