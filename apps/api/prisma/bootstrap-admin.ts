import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
const db = new PrismaClient();
async function main() {
  if (await db.user.count({ where: { role: 'SUPER_ADMIN' } })) throw new Error('A Super Admin already exists. Bootstrap will not replace it.');
  const { BOOTSTRAP_EMAIL: email, BOOTSTRAP_NAME: name, BOOTSTRAP_PASSWORD: password } = process.env;
  if (!email || !email.includes('@') || !name || !password || password.length < 16) throw new Error('Set BOOTSTRAP_EMAIL, BOOTSTRAP_NAME and a BOOTSTRAP_PASSWORD of at least 16 characters in the private API environment.');
  await db.user.create({ data: { name, email: email.toLowerCase(), passwordHash: await hash(password, 12), role: 'SUPER_ADMIN' } });
  console.log('First Super Admin created. Remove BOOTSTRAP_PASSWORD from the environment.');
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Bootstrap failed'); process.exitCode = 1; }).finally(() => db.$disconnect());
