import { useEffect, useRef } from 'react';

const properties = ['--art-rx', '--art-ry', '--art-x', '--art-y', '--art-glow-x', '--art-glow-y'];

// Animate children while the outer pointer target stays still.
export default function usePointerTilt() {
    const ref = useRef(null);
    const frame = useRef(0);
    const enabled = useRef(false);
    function reset() {
        if (frame.current) window.cancelAnimationFrame(frame.current);
        frame.current = 0;
        properties.forEach(property => ref.current?.style.removeProperty(property));
    }
    useEffect(() => {
        if (!window.matchMedia) return;
        const preference = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
        const update = () => { enabled.current = preference.matches; if (!preference.matches) reset(); };
        update(); preference.addEventListener('change', update);
        return () => { preference.removeEventListener('change', update); reset(); };
    }, []);
    function move(event) {
        if (!enabled.current || event.pointerType === 'touch') return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
        const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
        if (frame.current) window.cancelAnimationFrame(frame.current);
        frame.current = window.requestAnimationFrame(() => {
            frame.current = 0;
            const style = ref.current?.style;
            if (!style) return;
            style.setProperty('--art-rx', `${-y * 3.5}deg`);
            style.setProperty('--art-ry', `${x * 4.5}deg`);
            style.setProperty('--art-x', `${x * 6}px`);
            style.setProperty('--art-y', `${y * 5}px`);
            style.setProperty('--art-glow-x', `${50 + x * 18}%`);
            style.setProperty('--art-glow-y', `${50 + y * 18}%`);
        });
    }
    return { ref, onPointerMove: move, onPointerLeave: reset, onPointerCancel: reset };
}
