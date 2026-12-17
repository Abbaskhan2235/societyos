import type { Express } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import type { CoreServices } from '../../core/contracts.js';
import { mediaService } from './service.js';
import { mediaId,MAX_FILE_BYTES,MAX_REQUEST_FILE_BYTES } from './validation.js';
export function mediaRoutes(app:Express,core:CoreServices) {
  const service=mediaService(core);
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_FILE_BYTES,files:1,fields:0,parts:1}}).single('file');
  const requestUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_REQUEST_FILE_BYTES,files:1,fields:0,parts:1}}).single('file');
  const limiter=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,handler:(_req,res)=>{res.status(429).json({error:'Too many uploads. Please wait before retrying.'});}});
  app.post('/api/requests/:id/media',async(req,res,next)=>{await service.requestAccess(await core.actor(req),mediaId.parse(req.params.id),true);res.locals.uploadLimitMB=25;next();},limiter,requestUpload,async(req,res)=>res.status(201).json({item:await service.uploadRequest(await core.actor(req),mediaId.parse(req.params.id),req.file)}));
  app.get('/api/requests/:id/media',async(req,res)=>res.json({items:await service.listRequest(await core.actor(req),mediaId.parse(req.params.id))}));
  app.post('/api/providers/me/societies/:id/documents',async(req,_res,next)=>{const actor=await core.actor(req);if(!actor.provider)return core.fail(403,'Provider profile required');await service.documentAccess(actor,actor.provider.id,mediaId.parse(req.params.id),true);next();},limiter,upload,async(req,res)=>res.status(201).json({item:await service.uploadDocument(await core.actor(req),mediaId.parse(req.params.id),req.file)}));
  app.get('/api/providers/:id/societies/:societyId/documents',async(req,res)=>res.json({items:await service.listDocuments(await core.actor(req),mediaId.parse(req.params.id),mediaId.parse(req.params.societyId))}));
  app.get('/api/media/:id/content',async(req,res,next)=>{const file=await service.content(await core.actor(req),mediaId.parse(req.params.id));res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");res.type(file.mimeType);res.download(file.path,file.name,error=>{if(error)next(error);});});
  app.get('/api/media/:id/preview',async(req,res,next)=>{
    const file=await service.content(await core.actor(req),mediaId.parse(req.params.id));
    if(file.kind!=='REQUEST_ATTACHMENT'||!['image/jpeg','image/png','video/mp4','video/webm'].includes(file.mimeType))return core.fail(404,'Preview not available');
    res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-site','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'; sandbox"});
    res.type(file.mimeType).sendFile(file.path,{cacheControl:false},error=>{if(error)next(error);});
  });
}
