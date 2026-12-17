import { API,ApiError,readResponse } from '../../lib/http.js';
import { clearQueryCache } from '../../lib/query-cache.js';
import { workspaceApi } from '../workspace/api.js';
export const mediaApi={
  list:path=>workspaceApi.read(path,true),
  upload(path,file,onProgress) {
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('POST',API+path);xhr.withCredentials=true;xhr.responseType='json';xhr.timeout=60000;
      xhr.upload.onprogress=event=>{if(event.lengthComputable)onProgress(Math.round(event.loaded/event.total*100));};
      xhr.onerror=()=>reject(new ApiError('Upload failed. Check the connection and retry.',0));
      xhr.onabort=()=>reject(new ApiError('Upload cancelled.',0));
      xhr.ontimeout=()=>reject(new ApiError('Upload timed out. Please retry.',0));
      xhr.onload=()=>{try{const result=readResponse(xhr.response||{},xhr.status,path);clearQueryCache();onProgress(100);resolve(result);}catch(e){reject(e);}};
      const body=new FormData();body.append('file',file);xhr.send(body);
    });
  },
};
