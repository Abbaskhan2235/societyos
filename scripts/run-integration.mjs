import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { parse } from 'dotenv';

const env=parse(readFileSync('apps/api/.env','utf8'));
if(env.NODE_ENV === 'production') throw new Error('Integration tests are for development databases only.');
const port=Number(process.env.TEST_API_PORT || 4001);
const probe=createServer(); probe.listen(port,'127.0.0.1'); await once(probe,'listening'); await new Promise(resolve=>probe.close(resolve));
const base=`http://127.0.0.1:${port}/api`;
const suites=['integration.test.mjs','admin.integration.test.mjs','frontend-api.integration.test.mjs','backend-foundations.test.mjs','provider-registration.test.mjs','profile-images.test.mjs','profile-images.dom.test.mjs','local-hostnames.test.mjs','request-feedback.test.mjs','frontend.test.mjs'];
const selected=process.argv.slice(2);
if(selected.some(suite=>!suites.includes(suite))) throw new Error('Choose a known integration suite filename.');
for(const suite of selected.length?selected:suites) {
  // A separate owned API process per suite keeps rate limits/session state realistic
  // without modifying security settings on the application the user is running.
  const api=spawn(process.execPath,['dist/server.js'],{cwd:resolve('apps/api'),env:{...process.env,...env,PORT:String(port)},stdio:['ignore','pipe','inherit'],windowsHide:true});
  let exited=false; api.once('exit',()=>{exited=true;});
  try {
    let ready=false;
    for(let attempt=0;attempt<60;attempt++) {
      if(exited) throw new Error('Test API exited before becoming ready.');
      try { const result=await fetch(base+'/health'); if(result.ok) {ready=true;break;} } catch { /* Waiting for owned server startup. */ }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(!ready) throw new Error('Test API/database did not become healthy.');
    const runner=spawn(process.execPath,['--test',`scripts/${suite}`],{env:{...process.env,TEST_API_URL:['frontend.test.mjs','profile-images.dom.test.mjs'].includes(suite)?base+'/v1':base},stdio:'inherit',windowsHide:true});
    const [code]=await once(runner,'exit'); if(code !== 0) throw new Error(`${suite} failed.`);
  } finally {
    if(!exited) { const stopped=once(api,'exit'); api.kill('SIGTERM'); await stopped; }
  }
}
