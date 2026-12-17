import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parse } from 'dotenv';

const env = parse(readFileSync('apps/api/.env', 'utf8'));
const url = new URL(env.DATABASE_URL);
const database = decodeURIComponent(url.pathname.slice(1));
const args = [`--host=${url.hostname}`, `--port=${url.port || 3306}`, `--user=${decodeURIComponent(url.username)}`,
  '--default-character-set=utf8mb4', '--skip-comments', '--skip-add-drop-table', '--skip-add-locks', '--skip-lock-tables'];
function dump(extra) {
  const result = spawnSync(process.env.MYSQLDUMP_BIN || 'C:\\xampp\\mysql\\bin\\mysqldump.exe', [...args, ...extra, database], {
    encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) },
  });
  if (result.status !== 0) throw new Error('Database export failed. Check connectivity and MYSQLDUMP_BIN.');
  return result.stdout;
}
// Windows lower_case_table_names=1 exports lower-case names. Preserve Prisma's
// model spelling so the same SQL also works on case-sensitive MySQL installations.
const modelNames = new Map([...readFileSync('apps/api/prisma/schema.prisma', 'utf8').matchAll(/^model\s+(\w+)\s*\{/gm)]
  .map(([, name]) => [name.toLowerCase(), name]));
const schema = dump(['--no-data']).replace(/`([^`]+)`/g, (quoted, name) => modelNames.has(name.toLowerCase()) ? `\`${modelNames.get(name.toLowerCase())}\`` : quoted);
// Keep the Prisma migration history so db:migrate also works after a phpMyAdmin import.
const history = spawnSync(process.env.MYSQLDUMP_BIN || 'C:\\xampp\\mysql\\bin\\mysqldump.exe',
  [...args, '--no-create-info', '--skip-extended-insert', database, '_prisma_migrations'], {
    encoding: 'utf8', windowsHide: true, env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) },
  });
if (history.status !== 0) throw new Error('Migration history export failed. Run db:migrate before exporting.');
mkdirSync('database', { recursive: true });
if (existsSync('phpmyadmin.sql') && readFileSync('phpmyadmin.sql', 'utf8').includes('CREATE TABLE `pma__')) {
  copyFileSync('phpmyadmin.sql', 'database/phpmyadmin-settings-original.sql', 1);
}
writeFileSync('phpmyadmin.sql', `-- SocietyOS application schema for MySQL / MariaDB\n-- Import into an EMPTY dedicated database selected in phpMyAdmin.\n-- No DROP DATABASE, DROP TABLE, application records, passwords or sessions included.\n-- Set DATABASE_URL to that database, then run npm.cmd run db:seed for development accounts.\n-- SQL imports do not prompt for an application email/password. See README.md.\n\n${schema}\n${history.stdout}`, 'utf8');
console.log('Updated phpmyadmin.sql with the application schema and Prisma migration history (no application data).');
