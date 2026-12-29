// Colors matching the site's design
const COLORS = ['#f97316', '#fdba74', '#ffffff', '#000000'];

// Throws confetti up from an element, e.g. after a new PR. Skipped for users who prefer reduced motion.
// The library is only loaded once it's needed. The confetti is just decoration, so nothing happens if it can't be loaded.
export async function throwConfetti(element: HTMLElement | null) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
        const { default: confetti } = await import('canvas-confetti');

        // From the element's center, or the middle of the screen
        const box = element?.getBoundingClientRect();
        const origin = {
            x: box ? (box.left + box.width / 2) / window.innerWidth : 0.5,
            y: box ? (box.top + box.height / 2) / window.innerHeight : 0.5,
        };

        const shared = { origin, colors: COLORS, disableForReducedMotion: true };
        confetti({ ...shared, particleCount: 80, spread: 70, startVelocity: 40 });
        confetti({ ...shared, particleCount: 40, spread: 120, startVelocity: 25 });
    } catch (error) {
        console.error('Confetti error:', error);
    }
}
