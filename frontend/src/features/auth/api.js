import { http } from '../../lib/http.js';
export const authApi = {
    me: () => http('/auth/me'),
    login: (input) => http('/auth/login', 'POST', input),
    register: (input, cnic) => {
        if (input.role !== 'PROVIDER') return http('/auth/register', 'POST', input);
        const body = new FormData(); body.append('details', JSON.stringify(input));
        if (cnic) body.append('cnic', cnic);
        return http('/auth/register', 'POST', body);
    },
    logout: () => http('/auth/logout', 'POST'),
    resetPassword: (input) => http('/auth/reset-password', 'POST', input),
};
