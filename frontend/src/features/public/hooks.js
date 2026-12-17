import { useCallback, useEffect, useRef, useState } from 'react';
import { publicApi } from './api.js';
export function usePublicOptions(enabled = true) {
  const [options,setOptions] = useState(); const [error,setError] = useState(''); const version = useRef(0);
  const refresh = useCallback(async () => {
    if(!enabled) return;
    const request=++version.current; setError('');
    try { const result=await publicApi.options(); if(request === version.current) setOptions(result); return result; }
    catch(e) { if(request === version.current) setError(e.message); }
  }, [enabled]);
  useEffect(() => { void refresh(); return () => { version.current++; }; }, [refresh]);
  return { options,error,refresh };
}
