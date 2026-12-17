import { useEffect, useRef } from 'react';

const landingTargets = '.landing-services, .section-heading, .step-card, .community-band, .landing-about-panel, .role-access-card, .faq-heading, .faq-list details, .public-footer';

export default function useLandingReveal(selector = landingTargets) {
    const ref = useRef(null);
    useEffect(() => {
        const element = ref.current;
        if (!element || !window.IntersectionObserver || !window.matchMedia) return;
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        const items = [...element.querySelectorAll(selector)];
        const reveal = item => { item.dataset.reveal = 'visible'; observer.unobserve(item); };
        const observer = new window.IntersectionObserver(entries => {
            entries.forEach(entry => { if (entry.isIntersecting) reveal(entry.target); });
        }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });
        const update = () => {
            if (preference.matches) { observer.disconnect(); items.forEach(item => item.removeAttribute('data-reveal')); return; }
            items.forEach(item => {
                if (item.dataset.reveal === 'visible') return;
                // Never hide content already in the first viewport.
                if (item.getBoundingClientRect().top < window.innerHeight - 20) return;
                item.dataset.reveal = 'pending'; observer.observe(item);
            });
        };
        const focus = event => { const item = event.target.closest('[data-reveal="pending"]'); if (item) reveal(item); };
        update(); preference.addEventListener('change', update); element.addEventListener('focusin', focus);
        return () => { observer.disconnect(); preference.removeEventListener('change', update); element.removeEventListener('focusin', focus); items.forEach(item => item.removeAttribute('data-reveal')); };
    }, [selector]);
    return ref;
}
