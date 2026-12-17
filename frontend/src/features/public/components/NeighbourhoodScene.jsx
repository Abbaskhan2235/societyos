import { useEffect, useRef } from 'react';
import { ShieldCheck, Users } from 'lucide-react';

const properties = ['--scene-rx', '--scene-ry', '--scene-x', '--scene-y', '--glow-x', '--glow-y'];

export default function NeighbourhoodScene() {
    const element = useRef(null);
    const frame = useRef(0);
    const enabled = useRef(false);

    function reset() {
        if (frame.current) window.cancelAnimationFrame(frame.current);
        frame.current = 0;
        properties.forEach(property => element.current?.style.removeProperty(property));
    }

    useEffect(() => {
        if (!window.matchMedia) return;
        const preference = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
        const update = () => { enabled.current = preference.matches; if (!preference.matches) reset(); };
        update();
        preference.addEventListener('change', update);
        return () => { preference.removeEventListener('change', update); reset(); };
    }, []);

    function move(event) {
        if (!enabled.current || event.pointerType === 'touch') return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
        const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
        // Coalesce pointer events; keep React renders and layout out of the animation loop.
        if (frame.current) window.cancelAnimationFrame(frame.current);
        frame.current = window.requestAnimationFrame(() => {
            frame.current = 0;
            const style = element.current?.style;
            if (!style) return;
            style.setProperty('--scene-rx', `${-y * 3.5}deg`);
            style.setProperty('--scene-ry', `${x * 4.5}deg`);
            style.setProperty('--scene-x', `${x * 6}px`);
            style.setProperty('--scene-y', `${y * 5}px`);
            style.setProperty('--glow-x', `${50 + x * 18}%`);
            style.setProperty('--glow-y', `${50 + y * 18}%`);
        });
    }

    return <div ref={element} className="hero-art neighbourhood-scene" role="img" aria-label="A connected neighbourhood illustration" onPointerMove={move} onPointerLeave={reset} onPointerCancel={reset}>
        <div className="scene-aura" aria-hidden="true"/>
        <div className="scene-depth" aria-hidden="true">
            <div className="scene-ground-glow"/>
            <img className="neighbourhood-art" src="/theme/neighbourhood.png" alt="" fetchPriority="high" draggable={false}/>
            <div className="floating-card card-top"><span className="round-icon green dimensional-icon"><ShieldCheck size={24}/></span><div><strong>A little more peace of mind</strong><small>Verification managed by your society</small></div></div>
            <div className="floating-card card-bottom"><span className="round-icon green dimensional-icon"><Users size={24}/></span><div><strong>Better when we do it together</strong><small>Community-powered service campaigns</small></div></div>
        </div>
    </div>;
}
