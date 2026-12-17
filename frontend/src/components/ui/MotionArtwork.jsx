import usePointerTilt from '../../hooks/usePointerTilt.js';

export default function MotionArtwork({ className = '', children, ...props }) {
    const tilt = usePointerTilt();
    return <div className={`artwork-motion ${className}`} {...props} {...tilt}>
        <div className="artwork-motion-glow" aria-hidden="true"/>
        <div className="artwork-motion-depth">{children}</div>
    </div>;
}
