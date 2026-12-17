import { Prisma } from '@prisma/client';
import type { Actor, CoreServices } from '../../core/contracts.js';

const reviewSelect = { id:true,rating:true,comment:true,createdAt:true,bookingId:true,booking:{select:{provider:{select:{id:true,businessName:true}},request:{select:{title:true,society:{select:{id:true,name:true}},category:{select:{id:true,name:true}}}}}} } as const;
export function reviewService(core:CoreServices) {
  function societies(actor:Actor,selected?:string) {
    const ids=actor.memberships.filter(item=>item.approved&&item.status==='APPROVED'&&item.society.active).map(item=>item.societyId);
    if(selected&&!ids.includes(selected))return core.fail(403,'Society access denied');
    return selected?[selected]:ids;
  }
  function visible(actor:Actor,selected?:string):Prisma.ReviewWhereInput {
    if(actor.role==='PROVIDER')return {booking:{providerId:actor.provider?.id||'',...(selected?{request:{societyId:selected}}:{})}};
    if(actor.role==='SUPER_ADMIN')return selected?{booking:{request:{societyId:selected}}}:{};
    const ids=societies(actor,selected);
    return {OR:ids.map(id=>({booking:{request:{societyId:id},provider:{user:{active:true},eligibility:{some:{societyId:id,status:'VERIFIED'}}}}}))};
  }
  async function ratings(actor:Actor,providerIds:string[],selected?:string) {
    const result:Record<string,{average:number|null,count:number}>={};
    providerIds.forEach(id=>{result[id]={average:null,count:0};});
    if(!providerIds.length)return result;
    const local=actor.role==='RESIDENT'||actor.role==='SOCIETY_ADMIN';
    const ids=local?societies(actor,selected):selected?[selected]:undefined;
    if(ids&&!ids.length)return result;
    const rows=await core.db.$queryRaw<{providerId:string,average:Prisma.Decimal,total:bigint}[]>(Prisma.sql`
      SELECT b.providerId, AVG(r.rating) AS average, COUNT(*) AS total
      FROM Review r JOIN Booking b ON b.id=r.bookingId JOIN ServiceRequest sr ON sr.id=b.requestId
      WHERE b.providerId IN (${Prisma.join(providerIds)})
      ${actor.role==='PROVIDER'?Prisma.sql`AND b.providerId=${actor.provider?.id||''}`:Prisma.empty}
      ${ids?Prisma.sql`AND sr.societyId IN (${Prisma.join(ids)})`:Prisma.empty}
      ${local?Prisma.sql`AND EXISTS (SELECT 1 FROM ProviderSocietyEligibility e JOIN ProviderProfile p ON p.id=e.providerId JOIN User u ON u.id=p.userId WHERE e.providerId=b.providerId AND e.societyId=sr.societyId AND e.status='VERIFIED' AND u.active=1)`:Prisma.empty}
      GROUP BY b.providerId`);
    rows.forEach(row=>{result[row.providerId]={average:Math.round(Number(row.average)*10)/10,count:Number(row.total)};});
    return result;
  }
  return {
    ratings,
    async feedback(actor:Actor,providerId:string,selected:string|undefined,page:number) {
      const provider=await core.db.providerProfile.findFirst({where:{id:providerId,...(actor.role==='PROVIDER'?{userId:actor.id}:actor.role==='SUPER_ADMIN'?{}:{user:{active:true},eligibility:{some:{societyId:{in:societies(actor,selected)},status:'VERIFIED'}}})},select:{id:true,businessName:true}});
      if(!provider)return core.fail(404,'Provider feedback not found');
      if(actor.role==='SUPER_ADMIN')await core.audit(actor.id,'PROVIDER_REVIEW_OVERSIGHT',providerId);
      const where:Prisma.ReviewWhereInput={AND:[visible(actor,selected),{booking:{providerId}}]};
      const [reviews,total,summary]=await Promise.all([core.db.review.findMany({where,select:reviewSelect,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*20,take:20}),core.db.review.count({where}),ratings(actor,[providerId],selected)]);
      return {provider,rating:summary[providerId],reviews,total,page,pageSize:20};
    },
    async list(actor:Actor,selected:string|undefined,page:number,q:string) {
      core.requireRole(actor,'RESIDENT','PROVIDER','SOCIETY_ADMIN');
      const where:Prisma.ReviewWhereInput={AND:[actor.role==='RESIDENT'?{residentId:actor.id,...(selected?{booking:{request:{societyId:selected}}}:{})}:visible(actor,selected),{booking:{request:{title:{contains:q}}}}]};
      const [items,total]=await Promise.all([core.db.review.findMany({where,select:reviewSelect,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*20,take:20}),core.db.review.count({where})]);
      return {items,total,page};
    },
    async create(actor:Actor,id:string,input:{rating:number,comment:string}) {
      core.requireRole(actor,'RESIDENT');
      const booking=await core.db.booking.findFirst({where:{id,status:'COMPLETED',request:{residentId:actor.id}},include:{request:true,provider:{select:{userId:true}}}});
      if(!booking)return core.fail(404,'Completed booking not found');
      core.requireSociety(actor,booking.request.societyId);
      return core.db.$transaction(async tx=>{
        const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM Booking WHERE id=${id} AND status='COMPLETED' FOR UPDATE`;
        if(!locked.length)return core.fail(409,'Booking changed; refresh and retry');
        const review=await tx.review.create({data:{...input,bookingId:id,residentId:actor.id}});
        await tx.auditLog.create({data:{actorId:actor.id,action:'PROVIDER_REVIEW_SUBMITTED',entityId:review.id}});
        await tx.inAppNotification.create({data:{userId:booking.provider.userId,message:`New ${input.rating}-star review for ${booking.request.title}. View Customer feedback.`}});
        return review;
      });
    },
  };
}
