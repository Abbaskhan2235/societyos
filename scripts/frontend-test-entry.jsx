import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import App from '../frontend/src/app/App.jsx';
import { AuthProvider } from '../frontend/src/context/AuthContext.jsx';
import { SocietyProvider } from '../frontend/src/context/SocietyContext.jsx';
import { clearQueryCache } from '../frontend/src/lib/query-cache.js';
export { act, clearQueryCache };
export function mount(container, path) {
  const root = createRoot(container);
  root.render(<MemoryRouter initialEntries={[path]}><AuthProvider><SocietyProvider><App/></SocietyProvider></AuthProvider></MemoryRouter>);
  return root;
}
