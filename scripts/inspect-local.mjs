import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { compare } from 'bcryptjs';

const env = parse(readFileSync('apps/api/.env', 'utf8'));
const url = new URL(env.DATABASE_URL);
console.log({ host: url.hostname, port: url.port, database: url.pathname.slice(1), databaseUser: url.username, demoPasswordConfigured: !!env.DEMO_PASSWORD });
const db = new PrismaClient({ datasources: { db: { url: env.DATABASE_URL } } });
try {
  await db.$queryRaw`SELECT 1`;
  console.log({ connected: true, users: await db.user.count(), societies: await db.society.count() });
  for (const email of ['super@demo.societyos.test', 'admin1@demo.societyos.test', 'resident11@demo.societyos.test', 'provider11@demo.societyos.test']) {
    const user = await db.user.findUnique({ where: { email } });
    const passwordMatches = !!user && !!env.DEMO_PASSWORD && await compare(env.DEMO_PASSWORD, user.passwordHash);
    console.log({ email, exists: !!user, role: user?.role, passwordMatches });
    if (!passwordMatches || !user.active) process.exitCode = 1;
  }
} catch (error) {
  const code=error.code || error.errorCode || (/Authentication failed against database server/i.test(String(error.message)) ? 'P1000' : error.name);
  console.log({ connected: false, code });
  process.exitCode = 1;
} finally { await db.$disconnect(); }
