import { http } from '../../lib/http.js';
export const publicApi = { options: () => http('/public/options') };
