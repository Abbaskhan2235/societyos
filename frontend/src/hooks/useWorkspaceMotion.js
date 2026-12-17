import { useEffect, useRef } from 'react';

const surfaces = '.page-heading, .panel, .stat-card, .admin-module, .welcome-banner, .admin-banner, .community-tip';
const attribute = 'data-workspace-reveal';

// Discover async pages without remounting forms or touching application state.
export default function useWorkspaceMotion(scope) {
    const ref = useRef(null);
    useEffect(() => {
        const root = ref.current;
        if (!root || !window.matchMedia || !window.IntersectionObserver) return;
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        const tracked = new Set();
        let frame = 0;
        const reveal = (element, immediate = false) => {
            if (!tracked.has(element) || !root.contains(element)) return;
            element.setAttribute(attribute, immediate ? 'instant' : 'visible');
            intersection.unobserve(element);
        };
        const intersection = new window.IntersectionObserver(entries => {
            entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
        }, { threshold: 0.04, rootMargin: '0px 0px -16px 0px' });
        const clear = () => { tracked.forEach(element => element.removeAttribute(attribute)); tracked.clear(); };
        const scan = () => {
            tracked.forEach(element => {
                if (!root.contains(element)) { intersection.unobserve(element); element.removeAttribute(attribute); tracked.delete(element); }
            });
            root.querySelectorAll('.dashboard-content').forEach(content => {
                content.querySelectorAll(surfaces).forEach(element => {
                    if (tracked.has(element) || element.closest('.loading, .modal, [role="dialog"]')) return;
                    const parent = element.parentElement?.closest(surfaces);
                    if (parent && content.contains(parent)) return; // Never stack nested panel motion.
                    tracked.add(element);
                    const bounds = element.getBoundingClientRect();
                    if (!bounds.width || !bounds.height || element.contains(document.activeElement)) { reveal(element, true); return; }
                    if (bounds.top < window.innerHeight - 16) { reveal(element); return; }
                    element.setAttribute(attribute, 'pending'); intersection.observe(element);
                });
            });
        };
        const mutations = window.MutationObserver ? new window.MutationObserver(records => {
            if (preference.matches || frame || !records.some(record => record.removedNodes.length || [...record.addedNodes].some(node => node.nodeType === 1))) return;
            frame = window.requestAnimationFrame(() => { frame = 0; scan(); });
        }) : undefined;
        const cancel = () => { if (frame) window.cancelAnimationFrame(frame); frame = 0; };
        const update = () => {
            cancel(); intersection.disconnect(); mutations?.disconnect(); clear();
            if (preference.matches) return;
            scan(); mutations?.observe(root, { childList: true, subtree: true });
        };
        const focus = event => {
            let element = event.target.closest(`[${attribute}="pending"]`);
            while (element && root.contains(element)) {
                reveal(element, true); element = element.parentElement?.closest(`[${attribute}="pending"]`);
            }
        };
        update(); preference.addEventListener('change', update); root.addEventListener('focusin', focus);
        return () => { cancel(); intersection.disconnect(); mutations?.disconnect(); preference.removeEventListener('change', update); root.removeEventListener('focusin', focus); clear(); };
    }, [scope]);
    return ref;
}
