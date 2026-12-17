import type { PrismaClient, MediaKind } from '@prisma/client';
export const safeMedia={id:true,originalName:true,mimeType:true,sizeBytes:true,createdAt:true} as const;
export function mediaRepository(db:PrismaClient) {
  return {
    request:(id:string)=>db.serviceRequest.findUnique({where:{id},include:{society:{select:{active:true}},invitations:{select:{providerId:true}},booking:{include:{provider:{select:{userId:true}}}}}}),
    eligibility:(providerId:string,societyId:string)=>db.providerSocietyEligibility.findUnique({where:{providerId_societyId:{providerId,societyId}},include:{society:true}}),
    asset:(id:string)=>db.mediaAsset.findUnique({where:{id},include:{request:{include:{booking:{include:{provider:{select:{userId:true}}}}}}}}),
    listRequest:(requestId:string)=>db.mediaAsset.findMany({where:{requestId,kind:'REQUEST_ATTACHMENT'},select:safeMedia,orderBy:{createdAt:'asc'}}),
    listDocuments:(providerId:string,societyId:string)=>db.mediaAsset.findMany({where:{providerId,societyId,kind:'VERIFICATION_DOCUMENT'},select:safeMedia,orderBy:{createdAt:'asc'}}),
    async save(data:{ownerId:string,societyId:string,requestId?:string,providerId?:string,kind:MediaKind,originalName:string,mimeType:string,sizeBytes:number,storageKey:string,sha256:string},maximum:number) {
      return db.$transaction(async tx=> {
        const locked=data.requestId ? await tx.$queryRaw<{id:string}[]>`SELECT id FROM ServiceRequest WHERE id=${data.requestId} AND residentId=${data.ownerId} AND societyId=${data.societyId} AND status IN ('MATCHING','QUOTES_RECEIVED') FOR UPDATE` : await tx.$queryRaw<{id:string}[]>`SELECT id FROM ProviderSocietyEligibility WHERE providerId=${data.providerId} AND societyId=${data.societyId} FOR UPDATE`;
        if(!locked.length) return null;
        const count=await tx.mediaAsset.count({where:data.requestId ? {requestId:data.requestId} : {providerId:data.providerId,societyId:data.societyId}});
        if(count>=maximum) return null;
        const item=await tx.mediaAsset.create({data,select:safeMedia});
        await tx.auditLog.create({data:{actorId:data.ownerId,action:`${data.kind}_UPLOADED`,entityId:item.id}});
        return item;
      });
    },
  };
}
