import type { Actor, CoreServices } from '../../core/contracts.js';
import type { MembershipStatus } from '@prisma/client';
import { communityRepository } from './repository.js';
export function communityService(core:CoreServices) {
  const repo=communityRepository(core.db);
  function scope(actor:Actor,societyId:string,write=false) { core.requireRole(actor,...(write ? ['SOCIETY_ADMIN'] as const : ['SOCIETY_ADMIN','SUPER_ADMIN'] as const)); if(actor.role !== 'SUPER_ADMIN') core.requireSociety(actor,societyId); }
  return {
    async blocks(actor:Actor,id:string) { scope(actor,id); if(actor.role==='SUPER_ADMIN') await core.audit(actor.id,'BLOCKS_OVERSIGHT',id); return repo.blocks(id); },
    async houses(actor:Actor,id:string) { scope(actor,id); if(actor.role==='SUPER_ADMIN') await core.audit(actor.id,'HOUSES_OVERSIGHT',id); return repo.houses(id); },
    async createBlock(actor:Actor,id:string,name:string) { scope(actor,id,true); return repo.createBlock(actor.id,id,name); },
    async updateBlock(actor:Actor,societyId:string,id:string,name:string) { scope(actor,societyId,true); if(!await repo.block(id,societyId)) return core.fail(404,'Block not found'); return repo.updateBlock(actor.id,id,name); },
    async saveHouse(actor:Actor,societyId:string,input:{blockId:string,houseNumber:string,label?:string},id?:string) { scope(actor,societyId,true); const block=await repo.block(input.blockId,societyId); if(!block) return core.fail(400,'Choose a block in this society'); const existing=id ? await repo.house(id,societyId) : undefined; if(id && !existing) return core.fail(404,'House not found'); const label=input.label || existing?.label || `${block.name} - ${input.houseNumber}`; if(label.length>80) return core.fail(400,'House label must be at most 80 characters'); return repo.saveHouse(actor.id,societyId,{...input,label},id); },
    async memberships(actor:Actor,societyId:string) { scope(actor,societyId,true); return repo.memberships(societyId); },
    async review(actor:Actor,id:string,input:{status:MembershipStatus,reason:string,unitId?:string}) { core.requireRole(actor,'SOCIETY_ADMIN'); const membership=await repo.membership(id); if(!membership) return core.fail(404,'Resident membership not found'); scope(actor,membership.societyId,true); const unitId=input.unitId || membership.unitId; if(unitId && !await repo.house(unitId,membership.societyId)) return core.fail(400,'Choose a house in the resident’s society'); return repo.review(actor.id,id,membership.userId,input.status,input.reason,unitId); },
    async selectHouse(actor:Actor,input:{societyId:string,unitId:string}) {
      core.requireRole(actor,'RESIDENT'); core.requireSociety(actor,input.societyId);
      if(!await repo.house(input.unitId,input.societyId)) return core.fail(400,'Choose a house in your approved society');
      const item=await repo.selectHouse(actor.id,input.societyId,input.unitId);
      return item || core.fail(403,'Your society membership must be approved before choosing a house');
    },
  };
}
