import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
if (existsSync('apps/api/.env')) throw new Error('apps/api/.env already exists. Setup does not overwrite credentials.');
const dbPassword = randomBytes(24).toString('hex');
const demoPassword = randomBytes(18).toString('base64url');
const mysql = process.env.MYSQL_BIN || 'C:\\xampp\\mysql\\bin\\mysql.exe';
const sql = `CREATE DATABASE IF NOT EXISTS societyos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'societyos_app'@'127.0.0.1' IDENTIFIED BY '${dbPassword}';
ALTER USER 'societyos_app'@'127.0.0.1' IDENTIFIED BY '${dbPassword}';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES ON societyos.* TO 'societyos_app'@'127.0.0.1';`;
// This initial setup assumes XAMPP's initial local root account. For a secured root account,
// configure MYSQL_PWD in the process environment temporarily; it is never printed.
const result = spawnSync(mysql, ['--host=127.0.0.1', '--user=root'], { input: sql, encoding: 'utf8', windowsHide: true });
if (result.status !== 0) { console.error('Could not configure local database. Start XAMPP MySQL and check local root access.'); process.exit(1); }
writeFileSync('apps/api/.env', `DATABASE_URL="mysql://societyos_app:${dbPassword}@127.0.0.1:3306/societyos"\nPORT=4000\nWEB_ORIGIN=http://localhost:3000\nNODE_ENV=development\nDEMO_PASSWORD="${demoPassword}"\n`, { flag: 'wx' });
if (!existsSync('apps/web/.env.local')) writeFileSync('apps/web/.env.local', 'NEXT_PUBLIC_API_URL=http://localhost:4000/api\n', { flag: 'wx' });
console.log('Local development database account configured. Private credentials saved in ignored apps/api/.env.');
console.log('The database account has schema migration permissions only on societyos. Use a separate runtime account without DDL permissions for production.');
