import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { PrismaClient, Prisma, Role, BookingStatus, Verification, ComplaintStatus } from '@prisma/client';
import { hash, compare } from 'bcryptjs';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { canTransition, moneyToMinor } from './policy.js';
import { apiVersion } from './core/api-version.js';
import { frontendOrigins } from './core/origins.js';
import { communityRoutes } from './modules/community/routes.js';
import { mediaRoutes } from './modules/media/routes.js';
import { profileImageRoutes, imageMetadata } from './modules/profile-images/routes.js';
import { reviewService } from './modules/reviews/service.js';
import { canUseCnic, userImageData } from './modules/profile-images/policy.js';
import { MAX_FILE_BYTES } from './modules/media/validation.js';
import multer, { MulterError } from 'multer';

const db = new PrismaClient();
if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured in the private API environment.');
if(process.env.DATA_MODE && process.env.DATA_MODE !== 'mysql') throw new Error('This installation uses MySQL. JSON mode is not implemented; no automatic data fallback is allowed.');
const app = express();
const origin = process.env.WEB_ORIGIN || 'http://localhost:3000';
const production = process.env.NODE_ENV === 'production';
const allowedOrigins = frontendOrigins(origin, production);
app.disable('x-powered-by');
app.use(apiVersion);
app.use(helmet());
app.use(cors({ origin: (value, callback) => callback(null, !!value && allowedOrigins.has(value)), credentials: true }));
app.use(express.json({ limit: '128kb' }));
app.use((req,res,next)=>{
  if(res.locals.versioned && req.method==='GET' && req.path==='/api/categories') req.url=req.url.replace('/api/categories','/api/public/categories');
  if(res.locals.versioned && req.method==='POST' && /^\/api\/auth\/register\/(resident|provider)$/.test(req.path)) {
    const role=req.path.endsWith('/resident')?'RESIDENT':'PROVIDER';
    res.locals.registrationRole=role; req.url=req.url.replace(/\/register\/(resident|provider)/,'/register');
  }
  next();
});
app.use(cookieParser());
app.use('/api', (req, res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !allowedOrigins.has(req.headers.origin || '')) {
    res.status(403).json({ error: 'Untrusted request origin' }); return;
  }
  next();
});
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => { res.status(429).json({ error: 'Too many attempts. Please wait before trying again.' }); } });
class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (status: number, message: string): never => { throw new HttpError(status, message); };
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const publicUser = { id: true, name: true, email: true, role: true, active: true } as const;
const currentUser = async (req: Request) => {
  const token = req.cookies.societyos_session;
  if (!token || typeof token !== 'string') return fail(401, 'Please sign in');
  const session = await db.session.findUnique({ where: { id: digest(token) }, include: { user: {
    include: { memberships: { include: { society: true, unit: true } }, provider: { include: { categories: true, eligibility: true } } },
  } } });
  if (!session || session.expiresAt < new Date() || !session.user.active) return fail(401, 'Session expired or account suspended');
  return session.user;
};
type Actor = Awaited<ReturnType<typeof currentUser>>;
function requireRole(user: Actor, ...roles: Role[]) { if (!roles.includes(user.role)) fail(403, 'Your role cannot perform this action'); }
const societyIds = (user: Actor) => user.memberships.filter(m => m.approved && m.status==='APPROVED' && m.society.active).map(m => m.societyId);
function requireSociety(user: Actor, societyId: string) { if (!societyIds(user).includes(societyId)) fail(403, 'Society access denied'); }
const audit = (actorId: string, action: string, entityId: string) => db.auditLog.create({ data: { actorId, action, entityId } });
const reviews = reviewService({db,actor:currentUser,requireRole,requireSociety,fail,audit});
const idParam = (req: Request) => z.string().min(1).max(191).parse(req.params.id);
const text = z.string().trim().min(3).max(4000);
const title = z.string().trim().min(3).max(150);
const date = z.iso.datetime({ offset: true }).transform(v => new Date(v));
const querySchema = z.object({ page: z.coerce.number().int().min(1).default(1), q: z.string().max(100).default('') });
const pageArgs = (req: Request) => { const { page, q } = querySchema.parse(req.query); return { skip: (page - 1) * 20, take: 20, q, page }; };
async function selectedSociety(user: Actor, req?: Request) {
  if (!req || req.query.societyId === undefined) return undefined;
  const id = z.string().min(1).max(191).parse(req.query.societyId);
  if (user.role !== 'SUPER_ADMIN' && !societyIds(user).includes(id) && !(user.role === 'PROVIDER' && user.provider?.eligibility.some(e => e.societyId === id && e.status === 'VERIFIED'))) fail(403, 'Society access denied');
  if (!await db.society.findFirst({ where: { id, active: true } })) fail(403, 'Society is unavailable');
  return id;
}

async function requestScope(user: Actor, req?: Request): Promise<Prisma.ServiceRequestWhereInput> {
  const selected = await selectedSociety(user, req);
  if (user.role === 'SUPER_ADMIN') { await audit(user.id, 'PLATFORM_REQUEST_ACCESS', 'requests'); return selected ? { societyId: selected } : {}; }
  if (user.role === 'SOCIETY_ADMIN') return { societyId: selected || { in: societyIds(user) } };
  if (user.role === 'RESIDENT') return { residentId: user.id, societyId: selected || { in: societyIds(user) } };
  const eligibleSocieties = user.provider?.eligibility.filter(e => e.status === 'VERIFIED').map(e => e.societyId) || [];
  return { societyId: selected || { in: eligibleSocieties }, categoryId: { in: user.provider?.available ? user.provider.categories.map(c => c.categoryId) : [] }, society: { active: true }, invitations: { some: { providerId: user.provider?.id || '' } } };
}
async function ownedRequest(user: Actor, id: string) {
  const request = await db.serviceRequest.findFirst({ where: { AND: [{ id }, await requestScope(user)] } });
  return request || fail(404, 'Request not found');
}
async function bookingScope(user: Actor, req?: Request): Promise<Prisma.BookingWhereInput> {
  const selected = await selectedSociety(user, req);
  if (user.role === 'PROVIDER') return { providerId: user.provider?.id || '', ...(selected ? { request: { societyId: selected } } : {}) };
  return { request: await requestScope(user, req) };
}
app.get('/api/health', async (_req, res) => {
  try { await db.$queryRaw`SELECT 1`; res.json({ status: 'ok', database: 'connected' }); }
  catch { res.status(503).json({ status: 'unavailable', database: 'unreachable' }); }
});
app.get('/api/public/options', async (_req, res) => {
  const [societies, categories] = await Promise.all([
    db.society.findMany({ where: { active: true }, select: { id: true, name: true, units: { select: { id: true, label: true } } } }),
    db.serviceCategory.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
  ]);
  res.json({ societies, categories });
});
app.get('/api/public/categories',async(_req,res)=>res.json({items:await db.serviceCategory.findMany({where:{active:true},select:{id:true,name:true},orderBy:{name:'asc'}})}));
const registrationUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 1, fieldSize: 128 * 1024, parts: 2 } }).single('cnic');
app.post('/api/auth/register', authLimiter, registrationUpload, async (req, res) => {
  let body = req.body;
  if (req.is('multipart/form-data')) {
    const { details } = z.object({ details: z.string().min(1) }).strict().parse(body);
    try { body = JSON.parse(details); } catch { return fail(422, 'Registration details must contain valid JSON.'); }
    body = z.record(z.string(), z.unknown()).parse(body);
  }
  if (res.locals.registrationRole) body = { ...body, role: res.locals.registrationRole };
  const input = z.object({ name: z.string().trim().min(3).max(100), email: z.email().max(191).transform(v => v.toLowerCase()), password: z.string().min(12).max(72).refine(v => Buffer.byteLength(v, 'utf8') <= 72, 'Password must fit in 72 UTF-8 bytes'),
    role: z.enum(['RESIDENT', 'PROVIDER']), societyId: z.string().min(1).optional(), unitId: z.string().optional(),
    businessName: title.optional(), categoryIds: z.array(z.string()).max(20).default([]),
  }).superRefine((input, context) => {
    if (input.role === 'RESIDENT' && !input.societyId) context.addIssue({ code: 'custom', path: ['societyId'], message: 'Choose an active society' });
  }).parse(body);
  let cnic: ReturnType<typeof userImageData> | undefined;
  if (input.role === 'PROVIDER') {
    if (!req.file) return fail(422, 'A CNIC image is required to register as a provider.');
    try { cnic = userImageData(req.file); } catch (error) { return fail(422, (error as Error).message); }
  } else if (req.file) return fail(422, 'CNIC upload is not available for resident registration.');
  if (input.societyId && !await db.society.findFirst({ where: { id: input.societyId, active: true } })) fail(400, 'Choose an active society');
  if (input.role === 'RESIDENT' && input.unitId && !await db.unit.findFirst({ where: { id: input.unitId, societyId: input.societyId } })) fail(400, 'Choose a unit in your society');
  if (input.role === 'PROVIDER') {
    if (!input.businessName) fail(400, 'Business name is required');
    const count = await db.serviceCategory.count({ where: { id: { in: [...new Set(input.categoryIds)] }, active: true } });
    if (count !== input.categoryIds.length) fail(400, 'Invalid or duplicate categories');
  }
  const user = await db.user.create({ data: { name: input.name, email: input.email, passwordHash: await hash(input.password, 12), role: input.role,
    ...(input.role === 'RESIDENT' ? { memberships: { create: { societyId: input.societyId!, unitId: input.unitId, approved:false, status:'PENDING' } } } : {
      provider: { create: { businessName: input.businessName!, description: 'Profile pending completion',
        categories: { create: input.categoryIds.map(categoryId => ({ categoryId })) }, ...(input.societyId ? { eligibility: { create: { societyId: input.societyId } } } : {}) } },
      images: { create: { ...cnic!, kind: 'CNIC' } },
      audits: { create: { action: 'CNIC_IMAGE_UPLOADED', entityId: cnic!.id } },
    }),
  }, select: publicUser });
  res.status(201).json({ user });
});
app.post('/api/auth/login', authLimiter, async (req, res) => {
  const input = z.object({ email: z.email().transform(v => v.toLowerCase()), password: z.string().min(1).max(128), expectedRole: z.enum(Role).optional() }).parse(req.body);
  const user = await db.user.findUnique({ where: { email: input.email } });
  const valid = await compare(input.password, user?.passwordHash || '$2b$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');
  if (!user || !valid || !user.active) return fail(401, 'Invalid email or password');
  if (input.expectedRole && user.role !== input.expectedRole) return fail(403, 'This account belongs to a different workspace. Choose the workspace assigned to your account.');
  const token = randomBytes(32).toString('hex');
  await db.session.create({ data: { id: digest(token), userId: user.id, expiresAt: new Date(Date.now() + 8 * 3600000) } });
  res.cookie('societyos_session', token, { httpOnly: true, secure: production, sameSite: 'lax', maxAge: 8 * 3600000, path: '/api' });
  res.json({ user: { id: user.id, name: user.name, role: user.role } });
});
app.post('/api/auth/logout', async (req, res) => {
  if (req.cookies.societyos_session) await db.session.deleteMany({ where: { id: digest(req.cookies.societyos_session) } });
  res.clearCookie('societyos_session', { httpOnly: true, secure: production, sameSite: 'lax', path: '/api' }); res.json({ ok: true });
});
app.post('/api/auth/reset-password', authLimiter, async (req, res) => {
  const { token, password } = z.object({ token: z.string().min(32).max(128), password: z.string().min(12).max(128) }).parse(req.body);
  const passwordHash = await hash(password, 12);
  await db.$transaction(async tx => {
    const reset = await tx.passwordResetToken.findUnique({ where: { id: digest(token) } });
    if (!reset || reset.usedAt || reset.expiresAt < new Date()) return fail(400, 'Invalid or expired recovery token');
    const consumed = await tx.passwordResetToken.updateMany({ where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (!consumed.count) fail(400, 'Invalid or expired recovery token');
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: reset.userId } });
  });
  res.json({ ok: true });
});
app.post('/api/users/:id/recovery-token', authLimiter, async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const target = await db.user.findUnique({ where: { id: idParam(req) } });
  if (!target || !target.active) return fail(404, 'Active account not found');
  const token = randomBytes(32).toString('hex');
  await db.$transaction(async tx => {
    await tx.passwordResetToken.deleteMany({ where: { userId: target.id } });
    await tx.passwordResetToken.create({ data: { id: digest(token), userId: target.id, expiresAt: new Date(Date.now() + 15 * 60000) } });
    await tx.auditLog.create({ data: { actorId: user.id, action: 'RECOVERY_TOKEN_ISSUED', entityId: target.id } });
  });
  res.setHeader('Cache-Control', 'no-store'); res.json({ token, expiresInMinutes: 15 });
});
app.patch('/api/users/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  if (idParam(req) === user.id) fail(400, 'You cannot suspend your own account');
  await db.$transaction(async tx => {
    await tx.user.update({ where: { id: idParam(req) }, data: { active } });
    if (!active) await tx.session.deleteMany({ where: { userId: idParam(req) } });
    await tx.auditLog.create({ data: { actorId: user.id, action: active ? 'ACCOUNT_ACTIVATED' : 'ACCOUNT_SUSPENDED', entityId: idParam(req) } });
  }); res.json({ ok: true });
});
app.post('/api/societies/:id/admins', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const input = z.object({ name: z.string().trim().min(3).max(100), email: z.email().transform(v => v.toLowerCase()), password: z.string().min(12).max(128) }).parse(req.body);
  const society = await db.society.findUnique({ where: { id: idParam(req) } });
  if (!society) return fail(404, 'Society not found');
  const passwordHash = await hash(input.password, 12);
  const item = await db.$transaction(async tx => {
    const existing = await tx.user.findUnique({ where: { email: input.email } });
    if (existing && existing.role !== 'SOCIETY_ADMIN') fail(409, 'Email is assigned to a different role');
    const admin = existing || await tx.user.create({ data: { name: input.name, email: input.email, passwordHash, role: 'SOCIETY_ADMIN' } });
    await tx.societyMembership.upsert({ where: { userId_societyId: { userId: admin.id, societyId: society.id } }, create: { userId: admin.id, societyId: society.id, approved:true, status:'APPROVED' }, update: { approved: true, status:'APPROVED' } });
    await tx.auditLog.create({ data: { actorId: user.id, action: 'SOCIETY_ADMIN_ASSIGNED', entityId: society.id } });
    return { id: admin.id, name: admin.name, email: admin.email };
  }); res.status(201).json({ item });
});
app.post('/api/societies/:id/units', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SOCIETY_ADMIN'); requireSociety(user, idParam(req));
  const { label: unitLabel } = z.object({ label: z.string().trim().min(1).max(80) }).parse(req.body);
  const item = await db.unit.create({ data: { societyId: idParam(req), label: unitLabel } });
  await audit(user.id, 'UNIT_CREATED', item.id); res.status(201).json({ item });
});
app.get('/api/categories', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  res.json({ items: await db.serviceCategory.findMany({ orderBy: { name: 'asc' } }) });
});
app.get('/api/admin/categories',async(req,res)=>{
  const actor=await currentUser(req);requireRole(actor,'SUPER_ADMIN');
  const {skip,take,page,q}=pageArgs(req);const where={name:{contains:q}};
  const [items,total]=await Promise.all([db.serviceCategory.findMany({where,skip,take,orderBy:{name:'asc'}}),db.serviceCategory.count({where})]);res.json({items,total,page});
});
app.post('/api/categories', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const { name } = z.object({ name: z.string().trim().min(3).max(100) }).parse(req.body);
  const item = await db.serviceCategory.create({ data: { name } }); await audit(user.id, 'CATEGORY_CREATED', item.id); res.status(201).json({ item });
});
app.patch('/api/categories/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const input = z.object({ active: z.boolean() }).parse(req.body);
  await db.serviceCategory.update({ where: { id: idParam(req) }, data: input }); await audit(user.id, 'CATEGORY_UPDATED', idParam(req)); res.json({ ok: true });
});
app.get('/api/auth/me', async (req, res) => {
  const u = await currentUser(req);
  res.setHeader('Cache-Control', 'no-store');
  const images = await db.userImage.findMany({ where: { userId: u.id, ...(!canUseCnic(u.role) ? { kind: 'PROFILE' } : {}) }, select: imageMetadata });
  res.json({ user: { id: u.id, name: u.name, email: u.email, role: u.role, memberships: u.memberships, provider: u.provider, images } });
});
app.get('/api/dashboard', async (req, res) => {
  const user = await currentUser(req); const scope = await requestScope(user, req); const selected = await selectedSociety(user, req);
  const [requests, bookings, notifications, campaigns] = await Promise.all([
    db.serviceRequest.count({ where: scope }), db.booking.count({ where: await bookingScope(user, req) }),
    db.inAppNotification.count({ where: { userId: user.id, readAt: null } }),
    db.bulkCampaign.count({ where: { societyId: selected || (user.role === 'SUPER_ADMIN' ? undefined : { in: user.role === 'PROVIDER' ? user.provider?.eligibility.filter(e => e.status === 'VERIFIED').map(e => e.societyId) || [] : societyIds(user) }), status: 'ACTIVE', deadline: { gt: new Date() } } }),
  ]);
  const stats: Record<string, number> = { requests, bookings, notifications, campaigns };
  if (user.role === 'SUPER_ADMIN' || user.role === 'SOCIETY_ADMIN') {
    const filter = selected || { in: societyIds(user) };
    stats.users = await db.user.count({ where: user.role === 'SUPER_ADMIN' && !selected ? {} : { ...(user.role === 'SOCIETY_ADMIN' ? { role: 'RESIDENT' } : {}), memberships: { some: { societyId: filter } } } });
    stats.providers = await db.providerProfile.count({ where: user.role === 'SUPER_ADMIN' && !selected ? {} : { eligibility: { some: { societyId: filter } } } });
    stats.complaints = await db.complaint.count({ where: { ...(user.role === 'SUPER_ADMIN' ? { status: 'ESCALATED' } : {}), societyId: user.role === 'SUPER_ADMIN' && !selected ? undefined : filter } });
    stats.societies = await db.society.count({ where: user.role === 'SUPER_ADMIN' && !selected ? {} : { id: filter } });
  }
  res.json({ stats, recent: await db.serviceRequest.findMany({ where: scope, orderBy: { createdAt: 'desc' }, take: 5, include: { category: true } }) });
});
app.get('/api/reports', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN', 'SOCIETY_ADMIN');
  const requestWhere = await requestScope(user, req);
  const [requests, bookings, cash] = await Promise.all([
    db.serviceRequest.groupBy({ by: ['status'], where: requestWhere, _count: { _all: true } }),
    db.booking.groupBy({ by: ['status'], where: await bookingScope(user, req), _count: { _all: true } }),
    db.cashPaymentRecord.groupBy({ by: ['status'], where: { booking: await bookingScope(user, req) }, _count: { _all: true }, _sum: { amountMinor: true } }),
  ]);
  res.json({ requests, bookings, cash });
});
app.get('/api/requests', async (req, res) => {
  const user = await currentUser(req); const { skip, take, q, page } = pageArgs(req);
  const where: Prisma.ServiceRequestWhereInput = { AND: [await requestScope(user, req), { title: { contains: q } }] };
  const [items, total] = await Promise.all([db.serviceRequest.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { category: true, _count: { select: { quotations: true } } } }), db.serviceRequest.count({ where })]);
  res.json({ items, total, page });
});
app.post('/api/requests', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT');
  const input = z.object({ societyId: z.string(), categoryId: z.string(), title, description: text, preferredAt: date.optional() }).parse(req.body);
  requireSociety(user, input.societyId);
  if (!await db.serviceCategory.findFirst({ where: { id: input.categoryId, active: true } })) fail(400, 'Category unavailable');
  const providers = await db.providerProfile.findMany({ where: { available: true, user: { active: true }, categories: { some: { categoryId: input.categoryId } }, eligibility: { some: { societyId: input.societyId, status: 'VERIFIED' } } } });
  const item = await db.$transaction(async tx => {
    const request = await tx.serviceRequest.create({ data: { ...input, residentId: user.id, invitations: { create: providers.map(p => ({ providerId: p.id })) } } });
    if (providers.length) await tx.inAppNotification.createMany({ data: providers.map(p => ({ userId: p.userId, message: `New eligible request: ${input.title}` })) });
    return request;
  });
  res.status(201).json({ item });
});
app.get('/api/requests/:id', async (req, res) => {
  const user = await currentUser(req); const request = await ownedRequest(user, idParam(req));
  const item = await db.serviceRequest.findUnique({ where: { id: request.id }, include: { category: true, society: true,
    quotations: { where: user.role === 'PROVIDER' ? { providerId: user.provider?.id || '' } : {}, include: { provider: { select: { businessName: true } } } }, booking: true,
  } }); res.json({ item });
});
app.post('/api/requests/:id/cancel', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT');
  const request = await ownedRequest(user, idParam(req));
  const changed = await db.serviceRequest.updateMany({ where: { id: request.id, residentId: user.id, status: { in: ['MATCHING', 'QUOTES_RECEIVED'] } }, data: { status: 'CANCELLED' } });
  if (!changed.count) fail(409, 'Only unbooked open requests can be cancelled here');
  await audit(user.id, 'REQUEST_CANCELLED', request.id); res.json({ ok: true });
});
app.post('/api/requests/:id/quotes', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER'); const request = await ownedRequest(user, idParam(req));
  if (!['MATCHING', 'QUOTES_RECEIVED'].includes(request.status)) fail(409, 'Request no longer accepts quotes');
  const input = z.object({ amount: z.number().positive().max(10000000), scope: text, exclusions: z.string().max(4000).default('None'), durationHours: z.number().int().positive().max(1000), proposedAt: date }).parse(req.body);
  if (input.proposedAt < new Date()) fail(400, 'Proposed schedule must be in the future');
  const item = await db.$transaction(async tx => {
    const lock = await tx.serviceRequest.updateMany({ where: { id: request.id, status: { in: ['MATCHING', 'QUOTES_RECEIVED'] } }, data: { status: 'QUOTES_RECEIVED' } });
    if (lock.count !== 1) fail(409, 'Request no longer accepts quotes');
    const quote = await tx.quotation.create({ data: { requestId: request.id, providerId: user.provider!.id, amountMinor: moneyToMinor(input.amount), scope: input.scope, exclusions: input.exclusions, durationHours: input.durationHours, proposedAt: input.proposedAt } });
    await tx.inAppNotification.create({ data: { userId: request.residentId, message: `A quotation arrived for ${request.title}` } });
    return quote;
  }); res.status(201).json({ item });
});
app.post('/api/quotes/:id/select', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT');
  const quote = await db.quotation.findFirst({ where: { id: idParam(req), request: { residentId: user.id, societyId: { in: societyIds(user) } } }, include: { provider: true, request: true } });
  if (!quote) return fail(404, 'Quotation not found');
  const eligibility = await db.providerSocietyEligibility.findUnique({ where: { providerId_societyId: { providerId: quote.providerId, societyId: quote.request.societyId } }, include: { provider: { include: { user: true } } } });
  if (eligibility?.status !== 'VERIFIED' || !eligibility.provider.user.active) fail(409, 'Provider is no longer eligible');
  const item = await db.$transaction(async tx => {
    const lock = await tx.serviceRequest.updateMany({ where: { id: quote.requestId, status: 'QUOTES_RECEIVED' }, data: { status: 'BOOKED' } });
    if (lock.count !== 1) fail(409, 'A booking already exists or this request is closed');
    const selected = await tx.quotation.updateMany({ where: { id: quote.id, status: 'SUBMITTED' }, data: { status: 'SELECTED' } });
    if (selected.count !== 1) fail(409, 'Quotation is no longer selectable');
    await tx.quotation.updateMany({ where: { requestId: quote.requestId, id: { not: quote.id }, status: 'SUBMITTED' }, data: { status: 'NOT_SELECTED' } });
    const booking = await tx.booking.create({ data: { requestId: quote.requestId, quotationId: quote.id, providerId: quote.providerId,
      history: { create: { status: 'AWAITING_CONFIRMATION', actorId: user.id } }, cash: { create: { amountMinor: quote.amountMinor } },
    } });
    await tx.inAppNotification.create({ data: { userId: quote.provider.userId, message: `Your quotation was selected for ${quote.request.title}` } });
    await tx.auditLog.create({ data: { actorId: user.id, action: 'QUOTE_SELECTED', entityId: quote.id } });
    return booking;
  }); res.status(201).json({ item });
});
app.patch('/api/quotes/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER');
  const input = z.object({ withdraw: z.boolean().optional(), amount: z.number().positive().max(10000000).optional(), scope: text.optional() }).parse(req.body);
  const quote = await db.quotation.findFirst({ where: { id: idParam(req), providerId: user.provider?.id || '' }, include: { request: true } });
  if (!quote) return fail(404, 'Quotation not found');
  await db.$transaction(async tx => {
    const lock = await tx.serviceRequest.updateMany({ where: { id: quote.requestId, status: 'QUOTES_RECEIVED' }, data: { status: 'QUOTES_RECEIVED' } });
    if (!lock.count) fail(409, 'Request no longer permits quotation changes');
    const changed = await tx.quotation.updateMany({ where: { id: quote.id, status: 'SUBMITTED' }, data: { status: input.withdraw ? 'WITHDRAWN' : 'SUBMITTED', amountMinor: input.amount ? moneyToMinor(input.amount) : undefined, scope: input.scope } });
    if (!changed.count) fail(409, 'Only submitted quotations may be changed');
  }); res.json({ ok: true });
});
app.get('/api/bookings', async (req, res) => {
  const user = await currentUser(req); const { skip, take, page, q } = pageArgs(req); const where: Prisma.BookingWhereInput = { AND: [await bookingScope(user, req), { request: { title: { contains: q } } }] };
  const [items, total] = await Promise.all([db.booking.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { request: { include: { category: true } }, provider: { select: { businessName: true } }, quotation: true, cash: true, history: { orderBy: { createdAt: 'asc' } }, review: true } }), db.booking.count({ where })]);
  res.json({ items, total, page });
});
app.patch('/api/bookings/:id/status', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER', 'RESIDENT');
  const { status } = z.object({ status: z.enum(BookingStatus) }).parse(req.body);
  if (user.role === 'RESIDENT' && status !== 'CANCELLED') fail(403, 'Residents can only cancel eligible bookings');
  const booking = await db.booking.findFirst({ where: { AND: [{ id: idParam(req) }, await bookingScope(user)] }, include: { request: true } });
  if (!booking) return fail(404, 'Booking not found');
  if (!canTransition(booking.status, status)) fail(409, 'Invalid booking transition');
  await db.$transaction(async tx => {
    const changed = await tx.booking.updateMany({ where: { id: booking.id, status: booking.status }, data: { status } });
    if (!changed.count) fail(409, 'Booking changed; refresh and retry');
    await tx.bookingStatusHistory.create({ data: { bookingId: booking.id, actorId: user.id, status } });
    if (['IN_PROGRESS', 'COMPLETED', 'CANCELLED'].includes(status)) await tx.serviceRequest.update({ where: { id: booking.requestId }, data: { status: status as 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' } });
    await tx.inAppNotification.create({ data: { userId: booking.request.residentId, message: `Booking ${booking.request.title}: ${status.replaceAll('_', ' ')}${status==='COMPLETED'?'. Rate your provider from Bookings.':''}` } });
    await tx.auditLog.create({ data: { actorId: user.id, action: `BOOKING_${status}`, entityId: booking.id } });
  }); res.json({ ok: true });
});
app.patch('/api/bookings/:id/cash', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT', 'PROVIDER');
  const { status } = z.object({ status: z.enum(['REPORTED', 'CONFIRMED', 'DISPUTED']) }).parse(req.body);
  const booking = await db.booking.findFirst({ where: { AND: [{ id: idParam(req) }, await bookingScope(user)] }, include: { cash: true } });
  if (!booking) return fail(404, 'Booking not found');
  if (booking.status !== 'COMPLETED') fail(409, 'Cash recording is available after service completion');
  const previous = booking.cash!.status;
  if ((status === 'REPORTED' && (user.role !== 'RESIDENT' || previous !== 'UNRECORDED')) || (status === 'CONFIRMED' && (user.role !== 'PROVIDER' || previous !== 'REPORTED')) || (status === 'DISPUTED' && !['REPORTED', 'CONFIRMED'].includes(previous))) fail(403, 'Cash transition is not permitted');
  await db.$transaction(async tx => {
    const changed = await tx.cashPaymentRecord.updateMany({ where: { bookingId: booking.id, status: previous }, data: { status, actorId: user.id } });
    if (!changed.count) fail(409, 'Cash record changed; refresh');
    await tx.auditLog.create({ data: { actorId: user.id, action: `CASH_${status}`, entityId: booking.id } });
  }); res.json({ ok: true });
});
app.post('/api/bookings/:id/review', async (req, res) => {
  const user = await currentUser(req);
  const input = z.object({ rating: z.number().int().min(1).max(5), comment: text }).parse(req.body);
  res.status(201).json({ item: await reviews.create(user,idParam(req),input) });
});
app.get('/api/providers/:id/reviews',async(req,res)=>{
  const user=await currentUser(req);const selected=await selectedSociety(user,req);const {page}=pageArgs(req);
  res.json({item:await reviews.feedback(user,idParam(req),selected,page)});
});
app.get('/api/providers', async (req, res) => {
  const user = await currentUser(req); const { skip, take, q, page } = pageArgs(req);
  if (user.role === 'SUPER_ADMIN') await audit(user.id, 'PLATFORM_PROVIDER_ACCESS', 'providers');
  const where: Prisma.ProviderProfileWhereInput = { businessName: { contains: q }, ...(user.role === 'PROVIDER' ? { userId: user.id } : user.role === 'SUPER_ADMIN' ? {} : { eligibility: { some: { societyId: { in: societyIds(user) }, ...(user.role === 'RESIDENT' ? { status: 'VERIFIED' as const } : {}) } }, user: { active: true } }) };
  const selected = await selectedSociety(user, req);
  if (selected) where.AND = [{ eligibility: { some: { societyId: selected,...(user.role==='RESIDENT'?{status:'VERIFIED' as const}:{}) } } }];
  const [items, total] = await Promise.all([db.providerProfile.findMany({ where, skip, take, select: { id: true, businessName: true, description: true, available: true, categories: { include: { category: true } }, eligibility: { where: user.role === 'SUPER_ADMIN' || user.role === 'PROVIDER' ? {} : { societyId: { in: societyIds(user) } }, include: { society: { select: { name: true } } } } } }), db.providerProfile.count({ where })]);
  const ratings=await reviews.ratings(user,items.map(item=>item.id),selected);
  res.json({ items:items.map(item=>({...item,rating:ratings[item.id]})), total, page });
});
app.patch('/api/providers/eligibility/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SOCIETY_ADMIN', 'SUPER_ADMIN');
  const { status, reason } = z.object({ status: z.enum(Verification), reason: text }).parse(req.body);
  const eligibility = await db.providerSocietyEligibility.findUnique({ where: { id: idParam(req) }, include: { provider: true } });
  if (!eligibility) return fail(404, 'Provider eligibility not found');
  if (user.role === 'SOCIETY_ADMIN') requireSociety(user, eligibility.societyId);
  await db.$transaction(async tx => {
    await tx.providerSocietyEligibility.update({ where: { id: eligibility.id }, data: { status, records: { create: { status, reviewerId: user.id, reason } } } });
    await tx.auditLog.create({ data: { actorId: user.id, action: `VERIFICATION_${status}`, entityId: eligibility.id } });
    await tx.inAppNotification.create({ data: { userId: eligibility.provider.userId, message: `Provider verification: ${status}. ${reason.slice(0, 150)}` } });
  }); res.json({ ok: true });
});
app.get('/api/campaigns', async (req, res) => {
  const user = await currentUser(req); const { skip, take, page, q } = pageArgs(req);
  const ids = user.role === 'PROVIDER' ? user.provider?.eligibility.filter(e => e.status === 'VERIFIED').map(e => e.societyId) || [] : societyIds(user);
  const where = { societyId: await selectedSociety(user, req) || (user.role === 'SUPER_ADMIN' ? undefined : { in: ids }), title: { contains: q } };
  const [items, total] = await Promise.all([db.bulkCampaign.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { category: true, society: { select: { name: true } }, _count: { select: { participants: true } }, participants: { where: { residentId: user.id }, select: { residentId: true } }, offers: { where: user.role === 'PROVIDER' ? { providerId: user.provider?.id || '' } : {}, include: { provider: { select: { businessName: true } } } } } }), db.bulkCampaign.count({ where })]);
  res.json({ items, total, page });
});
app.post('/api/campaigns', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SOCIETY_ADMIN');
  const input = z.object({ title, description: text, societyId: z.string(), categoryId: z.string(), deadline: date }).parse(req.body);
  requireSociety(user, input.societyId); if (input.deadline <= new Date()) fail(400, 'Deadline must be in the future');
  res.status(201).json({ item: await db.bulkCampaign.create({ data: input }) });
});
app.post('/api/campaigns/:id/participation', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT'); const { join } = z.object({ join: z.boolean() }).parse(req.body);
  const campaign = await db.bulkCampaign.findFirst({ where: { id: idParam(req), societyId: { in: societyIds(user) }, status: 'ACTIVE', deadline: { gt: new Date() } } });
  if (!campaign) return fail(404, 'Active campaign not found');
  if (join) await db.campaignParticipation.upsert({ where: { campaignId_residentId: { campaignId: campaign.id, residentId: user.id } }, create: { campaignId: campaign.id, residentId: user.id }, update: {} });
  else await db.campaignParticipation.deleteMany({ where: { campaignId: campaign.id, residentId: user.id } });
  res.json({ ok: true });
});
app.post('/api/campaigns/:id/offers', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER');
  const input = z.object({ amount: z.number().positive().max(10000000), scope: text, perHome: z.boolean(), validUntil: date }).parse(req.body);
  const campaign = await db.bulkCampaign.findFirst({ where: { id: idParam(req), status: 'ACTIVE', deadline: { gt: new Date() } } });
  if (!campaign || !user.provider?.eligibility.some(e => e.societyId === campaign.societyId && e.status === 'VERIFIED') || !user.provider.categories.some(c => c.categoryId === campaign.categoryId)) return fail(403, 'Campaign eligibility required');
  if (input.validUntil <= new Date()) fail(400, 'Offer must have a future validity date');
  res.status(201).json({ item: await db.campaignOffer.create({ data: { campaignId: campaign.id, providerId: user.provider.id, amountMinor: moneyToMinor(input.amount), scope: input.scope, perHome: input.perHome, validUntil: input.validUntil } }) });
});
app.patch('/api/campaigns/:id/status', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SOCIETY_ADMIN');
  const { status } = z.object({ status: z.enum(['CLOSED', 'CANCELLED']) }).parse(req.body);
  const campaign = await db.bulkCampaign.findFirst({ where: { id: idParam(req), societyId: { in: societyIds(user) }, status: 'ACTIVE' }, include: { participants: true } });
  if (!campaign) return fail(404, 'Active campaign not found');
  await db.$transaction(async tx => {
    await tx.bulkCampaign.update({ where: { id: campaign.id }, data: { status } });
    if (campaign.participants.length) await tx.inAppNotification.createMany({ data: campaign.participants.map(p => ({ userId: p.residentId, message: `Campaign ${campaign.title}: ${status}` })) });
    await tx.auditLog.create({ data: { actorId: user.id, action: `CAMPAIGN_${status}`, entityId: campaign.id } });
  }); res.json({ ok: true });
});
app.get('/api/complaints', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT', 'SOCIETY_ADMIN', 'SUPER_ADMIN'); const { skip, take, page, q } = pageArgs(req);
  const where: Prisma.ComplaintWhereInput = user.role === 'RESIDENT' ? { residentId: user.id } : user.role === 'SOCIETY_ADMIN' ? { societyId: { in: societyIds(user) } } : { status: 'ESCALATED' };
  const selected = await selectedSociety(user, req);
  if (selected) where.societyId = selected;
  where.subject = { contains: q };
  if (user.role === 'SUPER_ADMIN') await audit(user.id, 'ESCALATED_COMPLAINT_ACCESS', 'complaints');
  const [items, total] = await Promise.all([db.complaint.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { history: { orderBy: { createdAt: 'asc' } } } }), db.complaint.count({ where })]); res.json({ items, total, page });
});
app.post('/api/complaints', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT');
  const input = z.object({ societyId: z.string(), subject: title, description: text, requestId: z.string().optional() }).parse(req.body);
  requireSociety(user, input.societyId);
  if (input.requestId) { const request = await ownedRequest(user, input.requestId); if (request.societyId !== input.societyId) fail(400, 'Request belongs to a different society'); }
  res.status(201).json({ item: await db.complaint.create({ data: { ...input, residentId: user.id, history: { create: { actorId: user.id, message: input.description, status: 'OPEN' } } } }) });
});
app.post('/api/complaints/:id/responses', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'RESIDENT', 'SOCIETY_ADMIN', 'SUPER_ADMIN');
  const { message, status } = z.object({ message: text, status: z.enum(ComplaintStatus) }).parse(req.body);
  const complaint = await db.complaint.findUnique({ where: { id: idParam(req) } }); if (!complaint) return fail(404, 'Complaint not found');
  if (user.role === 'RESIDENT') { if (complaint.residentId !== user.id) fail(404, 'Complaint not found'); if (status !== complaint.status) fail(403, 'Residents cannot change complaint status'); }
  if (user.role === 'SOCIETY_ADMIN') requireSociety(user, complaint.societyId);
  if (user.role === 'SUPER_ADMIN' && complaint.status !== 'ESCALATED') fail(403, 'Only escalated complaints are available');
  if (['CLOSED', 'RESOLVED'].includes(complaint.status)) fail(409, 'Complaint is closed');
  await db.$transaction(async tx => {
    await tx.complaint.update({ where: { id: complaint.id }, data: { status, history: { create: { actorId: user.id, message, status } } } });
    await tx.auditLog.create({ data: { actorId: user.id, action: `COMPLAINT_${status}`, entityId: complaint.id } });
    if (user.id !== complaint.residentId) await tx.inAppNotification.create({ data: { userId: complaint.residentId, message: `Complaint update: ${complaint.subject}` } });
  }); res.json({ ok: true });
});
app.get('/api/notifications', async (req, res) => {
  const user = await currentUser(req); const { skip, take, page } = pageArgs(req);
  const where = { userId: user.id }; const [items, total] = await Promise.all([db.inAppNotification.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }), db.inAppNotification.count({ where })]); res.json({ items, total, page });
});
app.patch('/api/notifications/:id/read', async (req, res) => {
  const user = await currentUser(req); const result = await db.inAppNotification.updateMany({ where: { id: idParam(req), userId: user.id }, data: { readAt: new Date() } });
  if (!result.count) fail(404, 'Notification not found'); res.json({ ok: true });
});
app.get('/api/societies', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN', 'SOCIETY_ADMIN');
  if (user.role === 'SUPER_ADMIN') await audit(user.id, 'SOCIETY_ACCESS', 'societies');
  const selected = await selectedSociety(user, req); const { q } = pageArgs(req);
  res.json({ items: await db.society.findMany({ where: { id: selected || (user.role === 'SUPER_ADMIN' ? undefined : { in: societyIds(user) }), name: { contains: q } }, include: { _count: { select: { memberships: true, requests: true } }, units: true } }) });
});
app.post('/api/societies', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN');
  const input = z.object({ name: title, address: title }).parse(req.body);
  const item = await db.society.create({ data: input }); await audit(user.id, 'SOCIETY_CREATED', item.id); res.status(201).json({ item });
});
app.patch('/api/societies/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN', 'SOCIETY_ADMIN');
  const schema = z.object({ name: title.optional(), address: z.string().trim().min(3).max(255).optional(), active: z.boolean().optional() }).strict();
  const input = schema.parse(req.body);
  if (!Object.keys(input).length) fail(400, 'Provide a society change');
  if (user.role === 'SOCIETY_ADMIN') {
    requireSociety(user, idParam(req));
    if (input.active !== undefined) fail(403, 'Only the Platform Super Admin can activate or suspend societies');
  }
  await db.$transaction(async tx => {
    await tx.society.update({ where: { id: idParam(req) }, data: input });
    await tx.auditLog.create({ data: { actorId: user.id, action: input.active === undefined ? 'SOCIETY_PROFILE_UPDATED' : input.active ? 'SOCIETY_ACTIVATED' : 'SOCIETY_SUSPENDED', entityId: idParam(req) } });
  }); res.json({ ok: true });
});
app.patch('/api/memberships/:id', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SOCIETY_ADMIN');
  const input = z.object({ approved: z.boolean(), unitId: z.string().min(1).optional() }).strict().parse(req.body);
  const membership = await db.societyMembership.findFirst({ where: { id: idParam(req), societyId: { in: societyIds(user) }, user: { role: 'RESIDENT' } } });
  if (!membership) return fail(404, 'Resident membership not found');
  if (input.unitId && !await db.unit.findFirst({ where: { id: input.unitId, societyId: membership.societyId } })) fail(400, 'Unit must belong to this resident’s society');
  await db.$transaction(async tx => {
    await tx.societyMembership.update({ where: { id: membership.id }, data: {...input,status:input.approved?'APPROVED':'SUSPENDED',reviewedById:user.id,reviewedAt:new Date(),reviewReason:'Membership updated through the existing administration endpoint.'} });
    await tx.auditLog.create({ data: { actorId: user.id, action: input.approved ? 'RESIDENT_MEMBERSHIP_UPDATED' : 'RESIDENT_MEMBERSHIP_SUSPENDED', entityId: membership.id } });
  }); res.json({ ok: true });
});
app.get('/api/users', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN', 'SOCIETY_ADMIN'); const { skip, take, q, page } = pageArgs(req);
  const where: Prisma.UserWhereInput = { name: { contains: q }, ...(user.role === 'SOCIETY_ADMIN' ? { role: 'RESIDENT', memberships: { some: { societyId: { in: societyIds(user) } } } } : {}) };
  const selected = await selectedSociety(user, req);
  if (selected) where.AND = [{ memberships: { some: { societyId: selected } } }];
  if (user.role === 'SUPER_ADMIN') await audit(user.id, 'PLATFORM_USERS_ACCESS', 'users');
  const [items, total] = await Promise.all([db.user.findMany({ where, skip, take, select: { ...publicUser, memberships: { where: user.role === 'SOCIETY_ADMIN' ? { societyId: { in: societyIds(user) } } : {}, select: { id: true, societyId: true, unitId: true, approved: true, status:true, society: { select: { name: true } }, unit: { select: { label: true } } } } }, orderBy: { createdAt: 'desc' } }), db.user.count({ where })]); res.json({ items, total, page });
});
app.get('/api/audit', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'SUPER_ADMIN'); const { skip, take, page } = pageArgs(req);
  await audit(user.id, 'AUDIT_ACCESS', 'audit');
  res.json({ items: await db.auditLog.findMany({ skip, take, orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true } } } }), total: await db.auditLog.count(), page });
});
app.patch('/api/profile', async (req, res) => {
  const user = await currentUser(req); const input = z.object({ name: z.string().trim().min(3).max(100), businessName: title.optional(), description: text.optional(), available: z.boolean().optional(), categoryIds: z.array(z.string().min(1)).min(1).max(20).optional() }).parse(req.body);
  if (input.categoryIds) {
    requireRole(user, 'PROVIDER');
    const unique = [...new Set(input.categoryIds)];
    if (unique.length !== input.categoryIds.length || await db.serviceCategory.count({ where: { id: { in: unique }, active: true } }) !== unique.length) fail(400, 'Choose active, unique service categories');
  }
  await db.$transaction(async tx => {
    await tx.user.update({ where: { id: user.id }, data: { name: input.name } });
    if (user.role === 'PROVIDER' && user.provider) {
      await tx.providerProfile.update({ where: { id: user.provider.id }, data: { businessName: input.businessName, description: input.description, available: input.available } });
      if (input.categoryIds) {
        await tx.providerServiceCategory.deleteMany({ where: { providerId: user.provider.id } });
        await tx.providerServiceCategory.createMany({ data: input.categoryIds.map(categoryId => ({ providerId: user.provider!.id, categoryId })) });
      }
    }
  });
  res.json({ ok: true });
});
app.post('/api/profile/coverage', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER');
  const { societyId } = z.object({ societyId: z.string().min(1) }).parse(req.body);
  if (!user.provider || !await db.society.findFirst({ where: { id: societyId, active: true } })) return fail(400, 'Choose an active society');
  const item = await db.providerSocietyEligibility.upsert({ where: { providerId_societyId: { providerId: user.provider.id, societyId } }, create: { providerId: user.provider.id, societyId, status: 'PENDING' }, update: {} });
  await audit(user.id, 'PROVIDER_COVERAGE_REQUESTED', item.id); res.json({ item });
});
app.get('/api/bookings/:id', async (req, res) => {
  const user = await currentUser(req);
  const item = await db.booking.findFirst({ where: { AND: [{ id: idParam(req) }, await bookingScope(user, req)] }, include: { request: { include: { category: true } }, provider: { select: { businessName: true } }, quotation: true, cash: true, history: { orderBy: { createdAt: 'asc' } }, review: true } });
  if (!item) return fail(404, 'Booking not found'); res.json({ item });
});
app.get('/api/campaigns/:id', async (req, res) => {
  const user = await currentUser(req); const selected = await selectedSociety(user, req);
  const ids = user.role === 'PROVIDER' ? user.provider?.eligibility.filter(e => e.status === 'VERIFIED').map(e => e.societyId) || [] : societyIds(user);
  const item = await db.bulkCampaign.findFirst({ where: { id: idParam(req), societyId: selected || (user.role === 'SUPER_ADMIN' ? undefined : { in: ids }) }, include: { category: true, society: { select: { name: true } }, _count: { select: { participants: true } }, participants: { where: { residentId: user.id }, select: { residentId: true } }, offers: { where: user.role === 'PROVIDER' ? { providerId: user.provider?.id || '' } : {}, include: { provider: { select: { businessName: true } } } } } });
  if (!item) return fail(404, 'Campaign not found'); res.json({ item });
});
app.get('/api/quotes', async (req, res) => {
  const user = await currentUser(req); requireRole(user, 'PROVIDER'); const { skip, take, page, q } = pageArgs(req); const selected = await selectedSociety(user, req);
  const where: Prisma.QuotationWhereInput = { providerId: user.provider?.id || '', request: { title: { contains: q }, ...(selected ? { societyId: selected } : {}) } };
  const [items,total] = await Promise.all([db.quotation.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { request: { select: { id: true, title: true } } } }), db.quotation.count({ where })]); res.json({ items,total,page });
});
app.get('/api/reviews', async (req, res) => {
  const user = await currentUser(req); const { page, q } = pageArgs(req); const selected = await selectedSociety(user, req);
  res.json(await reviews.list(user,selected,page,q));
});
app.post('/api/ai/classify', async (req, res) => {
  await currentUser(req); z.object({ description: text }).parse(req.body);
  res.json({ available: false, categoryId: null, message: 'AI is not configured. Please choose a category manually.' });
});
const core={db,actor:currentUser,requireRole,requireSociety,fail,audit};
communityRoutes(app,core);
mediaRoutes(app,core);
profileImageRoutes(app,core);
app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof z.ZodError) { res.status(res.locals.versioned?422:400).json({ error: error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; '), fields:Object.fromEntries(error.issues.map(i=>[i.path.join('.'),i.message])) }); return; }
  if(error instanceof MulterError) { res.status(error.code==='LIMIT_FILE_SIZE'?413:422).json({error:error.code==='LIMIT_FILE_SIZE'?`The file must be ${res.locals.uploadLimitMB||5} MB or smaller.`:'Use the correct upload field and only the accepted form fields; extra files are not accepted.'}); return; }
  if((error as {status?:number})?.status===413) { res.status(413).json({error:'Request payload is too large'}); return; }
  if(error instanceof SyntaxError && (error as {status?:number}).status===400) { res.status(400).json({error:'Malformed JSON body'}); return; }
  if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (['P2002', 'P2034'].includes(error.code)) { res.status(409).json({ error: 'A conflicting record exists. Refresh and retry.' }); return; }
    if (['P2003', 'P2025'].includes(error.code)) { res.status(400).json({ error: 'Related record is invalid or unavailable' }); return; }
  }
  res.status(503).json({ error: 'Service unavailable. Check the API and database, then retry.' });
});
const server = app.listen(Number(process.env.PORT || 4000), '127.0.0.1', () => console.log(`SocietyOS API listening on http://localhost:${process.env.PORT || 4000}`));
process.on('SIGTERM', () => server.close(() => { void db.$disconnect(); }));
