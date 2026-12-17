import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
const codes: Record<number,string> = { 400:'INVALID_INPUT',401:'UNAUTHENTICATED',403:'FORBIDDEN',404:'NOT_FOUND',409:'CONFLICT',413:'PAYLOAD_TOO_LARGE',422:'VALIDATION_ERROR',429:'RATE_LIMITED',503:'SERVICE_UNAVAILABLE' };
export const apiVersion: RequestHandler = (req,res,next) => {
  const versioned = /^\/api\/v1(?:\/|\?|$)/.test(req.url);
  res.locals.versioned = versioned; res.locals.requestId = randomUUID(); res.setHeader('X-Request-Id',res.locals.requestId);
  if(versioned) req.url=req.url.replace(/^\/api\/v1(?=\/|\?|$)/,'/api');
  const send=res.json.bind(res);
  res.json=body => {
    if(!versioned) return send(body);
    const meta={ requestId:res.locals.requestId };
    if(res.statusCode >= 400) return send({error:{code:codes[res.statusCode] || 'REQUEST_FAILED',message:typeof body?.error === 'string' ? body.error : 'Request failed',fields:body?.fields || {}},meta});
    if(Array.isArray(body?.items)) return send({data:body.items,meta:{...meta,page:body.page||1,pageSize:body.page?20:body.items.length,total:body.total??body.items.length,shape:'list'}});
    if(body && Object.hasOwn(body,'item')) return send({data:body.item,meta:{...meta,shape:'item'}});
    return send({data:body,meta:{...meta,shape:'object'}});
  };
  next();
};
