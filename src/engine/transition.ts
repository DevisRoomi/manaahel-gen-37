import { gsap } from 'gsap';
import { ease, prefersReducedMotion } from './env';

/**
 * Editorial architectural curtain transition between Astro ClientRouter routes.
 * Runs leave() IN PARALLEL with Astro fetching the next page so navigation feels instant.
 */
export function curtainLeave(): Promise<void> {
  const curtain = document.getElementById('curtain');
  if (!curtain || prefersReducedMotion()) return Promise.resolve();

  const panel = curtain.querySelector<HTMLElement>('.curtain__panel');
  const mark = curtain.querySelector<HTMLElement>('.curtain__mark');
  if (!panel) return Promise.resolve();

  return new Promise((resolve) => {
    gsap.killTweensOf([curtain, panel, mark]);
    gsap.set(curtain, { autoAlpha: 1, pointerEvents: 'auto' });
    gsap.set(panel, { clipPath: 'inset(100% 0% 0% 0%)' });
    if (mark) gsap.set(mark, { autoAlpha: 0, y: 12 });

    const tl = gsap.timeline({ onComplete: resolve });
    tl.to(panel, {
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: 0.48,
      ease: ease.inOut,
    });
    if (mark) {
      tl.to(mark, { autoAlpha: 0.9, y: 0, duration: 0.28, ease: ease.out }, 0.16);
    }
  });
}

export function curtainEnter(): Promise<void> {
  const curtain = document.getElementById('curtain');
  if (!curtain || prefersReducedMotion()) {
    if (curtain) gsap.set(curtain, { autoAlpha: 0, pointerEvents: 'none' });
    return Promise.resolve();
  }

  const panel = curtain.querySelector<HTMLElement>('.curtain__panel');
  const mark = curtain.querySelector<HTMLElement>('.curtain__mark');
  if (!panel) return Promise.resolve();

  return new Promise((resolve) => {
    gsap.killTweensOf([curtain, panel, mark]);
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(curtain, { autoAlpha: 0, pointerEvents: 'none' });
        resolve();
      },
    });
    if (mark) {
      tl.to(mark, { autoAlpha: 0, y: -10, duration: 0.2, ease: 'power2.in' }, 0);
    }
    tl.to(
      panel,
      {
        clipPath: 'inset(0% 0% 100% 0%)',
        duration: 0.56,
        ease: ease.inOut,
      },
      0.06
    );
  });
}
