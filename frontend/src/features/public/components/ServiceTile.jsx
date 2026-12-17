import Link from '../../../components/ui/Link.jsx';
import usePointerTilt from '../../../hooks/usePointerTilt.js';
import { ArrowRight } from 'lucide-react';

export default function ServiceTile({ icon: Icon, label, description }) {
    const tilt = usePointerTilt();
    return <Link href="/register" className="service-tile" {...tilt}>
        <span className="service-tile-icon dimensional-icon"><Icon size={34} strokeWidth={1.8}/></span>
        <span className="service-tile-label">{label}</span>
        {description && <><span className="service-tile-description">{description}</span><span className="service-tile-action">Request this service<ArrowRight size={15} aria-hidden="true"/></span></>}
    </Link>;
}
