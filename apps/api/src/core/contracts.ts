import type { Request } from 'express';
import type { Prisma, PrismaClient, Role } from '@prisma/client';
export type Actor = Prisma.UserGetPayload<{ include: { memberships: { include: { society: true, unit: true } }, provider: { include: { categories: true, eligibility: true } } } }>;
export interface CoreServices {
  db: PrismaClient;
  actor(req: Request): Promise<Actor>;
  requireRole(actor: Actor, ...roles: Role[]): void;
  requireSociety(actor: Actor, societyId: string): void;
  fail(status: number, message: string): never;
  audit(actorId: string, action: string, entityId: string): Promise<unknown>;
}
