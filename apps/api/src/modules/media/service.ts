import { randomUUID, createHash } from 'node:crypto';
import { mkdir,writeFile,unlink,access } from 'node:fs/promises';
import { resolve,join,basename,dirname,sep } from 'node:path';
import { tmpdir } from 'node:os';
import type { Actor,CoreServices } from '../../core/contracts.js';
import { inspectFile, FileValidationError } from './validation.js';
import { mediaRepository } from './repository.js';

export function mediaService(core:CoreServices) {
  const repo=mediaRepository(core.db);
  const project=resolve('../..');
  const database=new URL(process.env.DATABASE_URL!).pathname.slice(1).replace(/[^a-zA-Z0-9_-]/g,'_');
  const storage=resolve(process.env.MEDIA_STORAGE_DIR || join(process.env.LOCALAPPDATA || tmpdir(),'SocietyOS','private-media',database));
  const staticRoot=process.env.APACHE_DOCUMENT_ROOT || (basename(dirname(project)).toLowerCase()==='htdocs'?dirname(project):project);
  const inside=(root:string)=>storage.toLowerCase()===root.toLowerCase() || storage.toLowerCase().startsWith(root.toLowerCase()+sep);
  if(inside(project)||inside(resolve(staticRoot))) throw new Error('Private media storage must be outside the public/project web root.');
  function scope(actor:Actor,societyId:string) { if(actor.role==='SUPER_ADMIN') return; if(actor.role!=='SOCIETY_ADMIN' || !actor.memberships.some(member=>member.societyId===societyId && member.approved && member.status==='APPROVED' && member.society.active)) return core.fail(404,'Private files not found'); }
  async function requestAccess(actor:Actor,requestId:string,write=false) {
    const request=await repo.request(requestId); if(!request) return core.fail(404,'Request not found');
    if(write) { core.requireRole(actor,'RESIDENT'); if(request.residentId!==actor.id) return core.fail(404,'Request not found'); core.requireSociety(actor,request.societyId); if(!['MATCHING','QUOTES_RECEIVED'].includes(request.status)) return core.fail(409,'Attachments may only be added to an open, unbooked request'); }
    else if(actor.role==='RESIDENT') { if(request.residentId!==actor.id) return core.fail(404,'Request not found'); core.requireSociety(actor,request.societyId); }
    else if(actor.role==='PROVIDER') {
      const provider=actor.provider;
      const verified=provider?.eligibility.some(item=>item.societyId===request.societyId && item.status==='VERIFIED');
      if(!provider || !verified || !request.society.active) return core.fail(404,'Attachments not found');
      if(request.booking) { if(request.booking.provider.userId!==actor.id) return core.fail(404,'Attachments not found'); }
      else if(!['MATCHING','QUOTES_RECEIVED'].includes(request.status) || !provider.available || !provider.categories.some(item=>item.categoryId===request.categoryId) || !request.invitations.some(item=>item.providerId===provider.id)) return core.fail(404,'Attachments not found');
    }
    else return core.fail(404,'Attachments not found');
    return request;
  }
  async function documentAccess(actor:Actor,providerId:string,societyId:string,write=false) {
    if(actor.role==='PROVIDER') { if(actor.provider?.id!==providerId) return core.fail(404,'Documents not found'); }
    else { if(write) return core.fail(403,'Only the provider can upload their documents'); scope(actor,societyId); }
    const eligibility=await repo.eligibility(providerId,societyId); if(!eligibility || !eligibility.society.active) return core.fail(404,'Coverage application not found');
    return eligibility;
  }
  async function store(actor:Actor,file:Express.Multer.File|undefined,context:{societyId:string,requestId?:string,providerId?:string}) {
    let verified:ReturnType<typeof inspectFile>;
    try { verified=inspectFile(file,!!context.requestId); } catch(error) { return core.fail(error instanceof FileValidationError?error.status:422,(error as Error).message); }
    const storageKey=randomUUID()+verified.extension;
    await mkdir(storage,{recursive:true}); const path=join(storage,storageKey); await writeFile(path,file!.buffer,{flag:'wx'});
    try {
      const item=await repo.save({...context,ownerId:actor.id,kind:context.requestId?'REQUEST_ATTACHMENT':'VERIFICATION_DOCUMENT',originalName:verified.originalName,mimeType:verified.mime,sizeBytes:file!.buffer.length,storageKey,sha256:createHash('sha256').update(file!.buffer).digest('hex')},context.requestId?5:10);
      if(!item) return core.fail(409,'This record changed or reached its private file limit. Refresh and retry.');
      return item;
    } catch(error) { await unlink(path).catch(()=>{}); throw error; }
  }
  return {
    requestAccess,documentAccess,
    async uploadRequest(actor:Actor,id:string,file:Express.Multer.File|undefined) { const request=await requestAccess(actor,id,true); return store(actor,file,{requestId:id,societyId:request.societyId}); },
    async uploadDocument(actor:Actor,societyId:string,file:Express.Multer.File|undefined) { if(!actor.provider) return core.fail(403,'Provider profile required'); await documentAccess(actor,actor.provider.id,societyId,true); return store(actor,file,{providerId:actor.provider.id,societyId}); },
    async listRequest(actor:Actor,id:string) { await requestAccess(actor,id); return repo.listRequest(id); },
    async listDocuments(actor:Actor,providerId:string,societyId:string) { await documentAccess(actor,providerId,societyId); if(actor.role!=='PROVIDER') await core.audit(actor.id,'VERIFICATION_FILES_VIEWED',providerId); return repo.listDocuments(providerId,societyId); },
    async content(actor:Actor,id:string) { const asset=await repo.asset(id); if(!asset) return core.fail(404,'File not found'); if(asset.kind==='REQUEST_ATTACHMENT' && asset.requestId) await requestAccess(actor,asset.requestId); else if(asset.kind==='VERIFICATION_DOCUMENT' && asset.providerId) await documentAccess(actor,asset.providerId,asset.societyId); else return core.fail(404,'File not found'); if(!/^[a-f0-9-]{36}\.(png|jpg|pdf|mp4|webm)$/.test(asset.storageKey)) return core.fail(404,'File not found'); const path=join(storage,asset.storageKey); await access(path).catch(()=>core.fail(404,'File content is unavailable')); await core.audit(actor.id,'PRIVATE_FILE_DOWNLOADED',asset.id); return {path,name:asset.originalName,mimeType:asset.mimeType,kind:asset.kind}; },
  };
}
