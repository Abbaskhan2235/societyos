import { workspaceApi } from '../workspace/api.js';
export const communityApi={
  list:(societyId,resource)=>workspaceApi.read(`/societies/${encodeURIComponent(societyId)}/${resource}`,true),
  saveBlock:(societyId,input,id)=>workspaceApi.mutate(`/societies/${encodeURIComponent(societyId)}/blocks${id?'/'+encodeURIComponent(id):''}`,id?'PATCH':'POST',input),
  saveHouse:(societyId,input,id)=>workspaceApi.mutate(`/societies/${encodeURIComponent(societyId)}/houses${id?'/'+encodeURIComponent(id):''}`,id?'PATCH':'POST',input),
  review:(id,input)=>workspaceApi.mutate(`/memberships/${encodeURIComponent(id)}/status`,'PATCH',input),
};
