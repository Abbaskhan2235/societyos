import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConnection } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const checkOnly=process.argv.includes('--check');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function listening(host,port) {
  return new Promise(resolve=>{
    const socket=createConnection({host,port});
    const finish=value=>{socket.destroy();resolve(value);};
    socket.setTimeout(700);
    socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));socket.once('timeout',()=>finish(false));
  });
}
async function main() {
  const path=join(root,'apps/api/.env');
  if(!existsSync(path)) throw new Error('Missing apps/api/.env. Follow the fresh setup in README.md.');
  const env=parse(readFileSync(path,'utf8'));
  if(env.NODE_ENV==='production') throw new Error('This shortcut is for local development only.');
  if(!env.DATABASE_URL) throw new Error('Configure DATABASE_URL privately in apps/api/.env.');
  let url;try{url=new URL(env.DATABASE_URL);}catch{throw new Error('Invalid DATABASE_URL in apps/api/.env.');}
  const dbPort=Number(url.port||3306);
  if(!await listening(url.hostname,dbPort)) {
    if(checkOnly) throw new Error('MySQL is stopped/unreachable. Run START-SOCIETYOS.cmd, or start MySQL in XAMPP.');
    if(process.platform!=='win32'||!['localhost','127.0.0.1'].includes(url.hostname)) throw new Error('Start your configured database server, then retry.');
    const xampp=resolve(process.env.XAMPP_DIR||'C:/xampp');
    const binary=join(xampp,'mysql/bin/mysqld.exe');const config=join(xampp,'mysql/bin/my.ini');
    if(!existsSync(binary)||!existsSync(config)) throw new Error('XAMPP MySQL was not found. Start MySQL yourself, or set XAMPP_DIR to the XAMPP installation.');
    const section=readFileSync(config,'utf8').split(/^\[mysqld\]\s*$/im)[1]?.split(/^\[/m)[0];
    const configuredPort=Number(section?.match(/^\s*port\s*=\s*(\d+)/im)?.[1]||3306);
    if(configuredPort!==dbPort) throw new Error('The configured database port differs from XAMPP. Start the correct MySQL server before retrying.');
    console.log('MySQL is stopped. Starting the existing XAMPP MySQL configuration...');
    const mysql=spawn(binary,[`--defaults-file=${config}`,'--standalone'],{cwd:xampp,detached:true,windowsHide:true,stdio:'ignore'});
    await once(mysql,'spawn');let exited=false;mysql.once('exit',()=>{exited=true;});mysql.unref();
    let ready=false;
    for(let attempt=0;attempt<60;attempt++) {
      if(await listening(url.hostname,dbPort)){ready=true;break;}
      if(exited) break;
      await delay(250);
    }
    if(!ready) throw new Error('XAMPP MySQL did not start. Check XAMPP and mysql/data/mysql_error.log. No database reset or repair was attempted.');
  }
  const db=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
  try {
    await db.$queryRaw`SELECT 1`;
    await db.user.count();
  } catch(error) {
    const code=error.code||error.errorCode;
    if(code==='P1000'||/Authentication failed against database server/i.test(String(error.message))) throw new Error('MySQL rejected the configured application account. Run npm.cmd run db:check. If the local database account is missing, npm.cmd run db:setup recreates it without resetting existing data.');
    if(['P2021','P2022','P1003'].includes(code)) throw new Error('The configured application database/schema is missing. Follow README.md setup; do not reset an existing database.');
    throw new Error('Could not use the configured database. Run npm.cmd run db:check for a safe connection diagnosis.');
  } finally {await db.$disconnect();}
  console.log('Configured application database: connected.');
  if(checkOnly) return;
  const apiPort=Number(env.PORT||4000);const webPort=3000;
  const commands=[];
  if(await listening('127.0.0.1',apiPort)) {
    const response=await fetch(`http://127.0.0.1:${apiPort}/api/health`,{signal:AbortSignal.timeout(5000)}).catch(()=>null);
    if(!response?.ok||(await response.json()).database!=='connected') throw new Error(`The existing process on port ${apiPort} is not a healthy SocietyOS API. Restart its terminal, then retry.`);
    console.log('Existing SocietyOS API: ready.');
  } else commands.push('npm run dev -w apps/api');
  if(await listening('127.0.0.1',webPort)) {
    const response=await fetch(`http://127.0.0.1:${webPort}`,{signal:AbortSignal.timeout(5000)}).catch(()=>null);
    if(!response?.ok||!(/<title>SocietyOS/i.test(await response.text()))) throw new Error('Port 3000 is occupied by another application. Close that application or run the workspaces with your chosen ports.');
    console.log('Existing SocietyOS frontend: ready.');
  } else commands.push('npm run dev -w frontend');
  console.log('Open http://localhost:3000. Keep this terminal open while using the app.');
  console.log('MySQL runs separately; closing VS Code does not automatically restart it next time.');
  if(!commands.length) return;
  const child=spawn(process.execPath,[join(root,'node_modules/concurrently/dist/bin/concurrently.js'),'--kill-others',...commands],{cwd:root,stdio:'inherit',windowsHide:true});
  const [code]=await once(child,'exit');process.exitCode=code??1;
}
main().catch(error=>{console.error(`Startup failed: ${error.message}`);process.exitCode=1;});
