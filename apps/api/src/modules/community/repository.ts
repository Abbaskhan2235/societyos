import type { PrismaClient, MembershipStatus } from '@prisma/client';
export function communityRepository(db: PrismaClient) {
  return {
    blocks: (societyId: string) => db.block.findMany({where:{societyId},orderBy:{name:'asc'},include:{_count:{select:{units:true}}}}),
    block: (id: string, societyId: string) => db.block.findFirst({where:{id,societyId}}),
    houses: (societyId: string) => db.unit.findMany({where:{societyId},orderBy:{label:'asc'},include:{block:{select:{id:true,name:true}}}}),
    house: (id: string,societyId: string) => db.unit.findFirst({where:{id,societyId}}),
    memberships: (societyId: string) => db.societyMembership.findMany({where:{societyId,user:{role:'RESIDENT'}},include:{user:{select:{id:true,name:true,email:true,active:true}},unit:{include:{block:{select:{id:true,name:true}}}}},orderBy:{status:'asc'}}),
    membership: (id: string) => db.societyMembership.findFirst({where:{id,user:{role:'RESIDENT'}}}),
    createBlock: (actorId: string,societyId: string,name: string) => db.$transaction(async tx => { const item=await tx.block.create({data:{societyId,name}}); await tx.auditLog.create({data:{actorId,action:'BLOCK_CREATED',entityId:item.id}}); return item; }),
    updateBlock: (actorId: string,id: string,name: string) => db.$transaction(async tx => { const item=await tx.block.update({where:{id},data:{name}}); await tx.auditLog.create({data:{actorId,action:'BLOCK_UPDATED',entityId:id}}); return item; }),
    saveHouse: (actorId: string,societyId: string,input:{blockId:string,houseNumber:string,label:string},id?:string) => db.$transaction(async tx => { const item=id ? await tx.unit.update({where:{id},data:input}) : await tx.unit.create({data:{...input,societyId}}); await tx.auditLog.create({data:{actorId,action:id?'HOUSE_UPDATED':'HOUSE_CREATED',entityId:item.id}}); return item; }),
    review: (actorId:string,id:string,userId:string,status:MembershipStatus,reason:string,unitId:string|null) => db.$transaction(async tx => { const item=await tx.societyMembership.update({where:{id},data:{status,approved:status==='APPROVED',reviewedById:actorId,reviewedAt:new Date(),reviewReason:reason,unitId}}); await tx.auditLog.create({data:{actorId,action:`MEMBERSHIP_${status}`,entityId:id}}); await tx.inAppNotification.create({data:{userId,message:`Your society membership is now ${status.toLowerCase()}.${status==='APPROVED'&&!unitId?' Choose your house / unit in Profile.':''}`}}); return item; }),
    selectHouse: (actorId:string,societyId:string,unitId:string) => db.$transaction(async tx => {
      const saved=await tx.societyMembership.updateMany({where:{userId:actorId,societyId,approved:true,status:'APPROVED',society:{active:true}},data:{unitId}});
      if(saved.count!==1) return null;
      const item=await tx.societyMembership.findUniqueOrThrow({where:{userId_societyId:{userId:actorId,societyId}},include:{unit:true}});
      await tx.auditLog.create({data:{actorId,action:'RESIDENT_HOUSE_SELECTED',entityId:item.id}});
      return item;
    }),
  };
}
