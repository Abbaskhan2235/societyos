import { Link as RouterLink } from 'react-router-dom';
// Keep migrated component markup readable while using React Router throughout.
export default function Link({ href, to, ...props }) { return <RouterLink to={to || href} {...props}/>; }
