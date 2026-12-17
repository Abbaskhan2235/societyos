import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';
const env=parse(readFileSync('apps/api/.env','utf8')); const url=new URL(env.DATABASE_URL);
const database=decodeURIComponent(url.pathname.slice(1));
const directory=join(process.env.LOCALAPPDATA || tmpdir(),'SocietyOS','backups',database.replace(/[^a-zA-Z0-9_-]/g,'_'));
if(env.NODE_ENV === 'production' || !['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('This backup helper is for the configured local development database.');
const db=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
try {
  const rows=await db.$queryRawUnsafe('SHOW TABLES'); const counts={};
  for(const row of rows) { const table=Object.values(row)[0]; if(!/^[a-zA-Z0-9_]+$/.test(table)) throw new Error('Unexpected table identifier.'); counts[table]=Number((await db.$queryRawUnsafe(`SELECT COUNT(*) AS total FROM \`${table}\``))[0].total); }
  if(process.argv[2] === '--verify') {
    const snapshot=JSON.parse(readFileSync(join(directory,'latest-counts.json'),'utf8'));
    if(snapshot.database !== database) throw new Error('Backup database mismatch.');
    for(const [table,count] of Object.entries(snapshot.counts)) if(!(table in counts) || counts[table] < count) throw new Error(`Record preservation failed for ${table}.`);
    console.log('All pre-migration tables and row counts preserved.');
  } else {
    const result=spawnSync(process.env.MYSQLDUMP_BIN || 'C:\\xampp\\mysql\\bin\\mysqldump.exe', [`--host=${url.hostname}`,`--port=${url.port||3306}`,`--user=${decodeURIComponent(url.username)}`,'--single-transaction','--skip-lock-tables','--hex-blob','--default-character-set=utf8mb4',database], {encoding:'utf8',windowsHide:true,maxBuffer:128*1024*1024,env:{...process.env,MYSQL_PWD:decodeURIComponent(url.password)}});
    if(result.status !== 0) throw new Error('Database backup failed. Migration must not proceed.');
    mkdirSync(directory,{recursive:true}); const path=join(directory,`${database}-${Date.now()}.sql`);
    writeFileSync(path,result.stdout,{flag:'wx'}); writeFileSync(join(directory,'latest-counts.json'),JSON.stringify({database,path,counts},null,2));
    console.log(`Private database backup saved: ${path}. ${Object.keys(counts).length} table counts recorded.`);
  }
} finally { await db.$disconnect(); }
