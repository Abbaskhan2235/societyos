import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parse } from 'dotenv';

// Create missing local database/account components. Never reset existing schemas or passwords.
const env = parse(readFileSync('apps/api/.env', 'utf8'));
if (env.NODE_ENV === 'production') throw new Error('Local database setup is forbidden in production.');
const url = new URL(env.DATABASE_URL);
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('Local XAMPP connections only.');
const database = decodeURIComponent(url.pathname.slice(1));
const user = decodeURIComponent(url.username);
const password = decodeURIComponent(url.password);
if (!/^[a-zA-Z0-9_]+$/.test(database) || !/^[a-zA-Z0-9_]+$/.test(user)) throw new Error('Use letters, numbers and underscores for database and account names.');
const mysql = process.env.MYSQL_BIN || 'C:\\xampp\\mysql\\bin\\mysql.exe';
const args = ['--host=127.0.0.1', `--port=${url.port || 3306}`, '--user=root', '--batch', '--skip-column-names'];
function execute(sql) {
  const result = spawnSync(mysql, args, { input: sql, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error('Local database setup failed. Start XAMPP MySQL and check root access (MYSQL_PWD for a secured root account).');
  return result.stdout.trim();
}
const exists = execute(`SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='${database}';`);
const accountExists = execute(`SELECT COUNT(*) FROM mysql.user WHERE User='${user}' AND Host='127.0.0.1';`) !== '0';
if (exists !== '0' && accountExists) {
  console.log(`Database ${database} and its local account already exist; no changes made. Run db:check to verify access.`);
} else {
  // Hex literals avoid SQL-mode-dependent escaping of passwords. No secrets are logged.
  const account = accountExists ? '' : `SET @pw=CONVERT(0x${Buffer.from(password).toString('hex')} USING utf8mb4);
SET @createAccount=CONCAT('CREATE USER ''${user}''@''127.0.0.1'' IDENTIFIED BY ', QUOTE(@pw));
PREPARE create_account FROM @createAccount; EXECUTE create_account; DEALLOCATE PREPARE create_account;`;
  execute(`${account}
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES ON \`${database}\`.* TO '${user}'@'127.0.0.1';
${exists === '0' ? `CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;` : ''}`);
  console.log(`${exists === '0' ? 'Created database' : 'Preserved existing database'} ${database}; ${accountExists ? 'preserved existing' : 'created missing'} local account using private API configuration. Existing records and account passwords preserved.`);
}
