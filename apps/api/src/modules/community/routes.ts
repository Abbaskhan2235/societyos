import type { Express } from 'express';
import { z } from 'zod';
import type { CoreServices } from '../../core/contracts.js';
import { communityService } from './service.js';
const id=z.string().min(1).max(191); const name=z.string().trim().min(1).max(80);
const house=z.object({blockId:id,houseNumber:name,label:name.optional()}).strict();
export function communityRoutes(app:Express,core:CoreServices) {
  const service=communityService(core);
  app.patch('/api/profile/house',async(req,res)=>res.json({item:await service.selectHouse(await core.actor(req),z.object({societyId:id,unitId:id}).strict().parse(req.body))}));
  app.get('/api/societies/:id/blocks',async(req,res)=>res.json({items:await service.blocks(await core.actor(req),id.parse(req.params.id))}));
  app.post('/api/societies/:id/blocks',async(req,res)=>res.status(201).json({item:await service.createBlock(await core.actor(req),id.parse(req.params.id),z.object({name}).strict().parse(req.body).name)}));
  app.patch('/api/societies/:id/blocks/:blockId',async(req,res)=>res.json({item:await service.updateBlock(await core.actor(req),id.parse(req.params.id),id.parse(req.params.blockId),z.object({name}).strict().parse(req.body).name)}));
  app.get('/api/societies/:id/houses',async(req,res)=>res.json({items:await service.houses(await core.actor(req),id.parse(req.params.id))}));
  app.post('/api/societies/:id/houses',async(req,res)=>res.status(201).json({item:await service.saveHouse(await core.actor(req),id.parse(req.params.id),house.parse(req.body))}));
  app.patch('/api/societies/:id/houses/:houseId',async(req,res)=>res.json({item:await service.saveHouse(await core.actor(req),id.parse(req.params.id),house.parse(req.body),id.parse(req.params.houseId))}));
  app.get('/api/societies/:id/memberships',async(req,res)=>res.json({items:await service.memberships(await core.actor(req),id.parse(req.params.id))}));
  app.patch('/api/memberships/:id/status',async(req,res)=>res.json({item:await service.review(await core.actor(req),id.parse(req.params.id),z.object({status:z.enum(['PENDING','APPROVED','REJECTED','SUSPENDED']),reason:z.string().trim().min(3).max(500),unitId:id.optional()}).strict().parse(req.body))}));
}
