import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// Use only a new, uniquely named test database. Never import into existing data.
const database = `societyos_import_check_${Date.now()}`;
const mysql = process.env.MYSQL_BIN || 'C:\\xampp\\mysql\\bin\\mysql.exe';
const args = ['--host=127.0.0.1', '--user=root', '--batch', '--skip-column-names'];
function execute(sql, selected) {
  const result = spawnSync(mysql, [...args, ...(selected ? [selected] : [])], { input: sql, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error('SQL import verification failed. Check local root access (MYSQL_PWD if needed).');
  return result.stdout.trim();
}
execute(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
try {
  execute(readFileSync('phpmyadmin.sql', 'utf8'), database);
  const models = [...readFileSync('apps/api/prisma/schema.prisma', 'utf8').matchAll(/^model\s+(\w+)\s*\{/gm)].map(([, name]) => name);
  const tableCount = Number(execute(`SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='${database}';`));
  if (tableCount !== models.length + 1) throw new Error('Imported table count does not match Prisma models and migration history.');
  for (const model of models) {
    if (execute(`SELECT COUNT(*) FROM \`${model}\`;`, database) !== '0') throw new Error('Schema export unexpectedly includes application data.');
  }
  const migrations=readdirSync('apps/api/prisma/migrations',{withFileTypes:true}).filter(entry=>entry.isDirectory()).length;
  if (Number(execute('SELECT COUNT(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL;', database)) !== migrations) throw new Error('Incomplete migration history.');
  const diff = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'diff',
    '--from-url', `mysql://root:${encodeURIComponent(process.env.MYSQL_PWD || '')}@127.0.0.1:3306/${database}`,
    '--to-schema-datamodel', 'apps/api/prisma/schema.prisma', '--exit-code'], { encoding: 'utf8', windowsHide: true });
  if (diff.status !== 0) throw new Error(`Imported schema differs from Prisma (${diff.status}). ${diff.stdout}`);
  console.log(`SQL import passed: ${models.length} application tables, ${migrations} migrations, no application records, no Prisma schema drift.`);
} finally {
  // This script created the database exclusively for this check.
  execute(`DROP DATABASE \`${database}\`;`);
}
