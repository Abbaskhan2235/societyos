import { build } from 'esbuild';
await build({ entryPoints: ['src/main.jsx'], outdir: '.module-check', bundle: true, write: false, format: 'esm', jsx: 'automatic', logLevel: 'warning', external: ['react','react-dom/client','react-router-dom','lucide-react'] });
console.log('Frontend JavaScript/JSX syntax and module graph passed.');
