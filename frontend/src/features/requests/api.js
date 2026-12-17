import { workspaceApi } from '../workspace/api.js';
export const requestsApi = {
  detail: id => workspaceApi.read(`/requests/${encodeURIComponent(id)}`),
  create: input => workspaceApi.mutate('/requests','POST',input),
  suggestCategory: description => workspaceApi.mutate('/ai/classify','POST',{ description }),
};
