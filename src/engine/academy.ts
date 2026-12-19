import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './env';

gsap.registerPlugin(ScrollTrigger);

let academyCtx: gsap.Context | null = null;

/**
 * Scroll-linked vertical gold curriculum spine (Groundbreak pattern)
 * and calm editorial reveals for the standalone /academy page.
 */
export function initAcademyMotion(): void {
  academyCtx?.revert();
  const spineWrap = document.querySelector<HTMLElement>('[data-curriculum-spine]');
  if (!spineWrap || prefersReducedMotion()) return;

  academyCtx = gsap.context(() => {
    const progressLine = spineWrap.querySelector<HTMLElement>('[data-spine-fill]');
    const steps = Array.from(spineWrap.querySelectorAll<HTMLElement>('[data-spine-step]'));

    if (progressLine) {
      gsap.fromTo(
        progressLine,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: spineWrap,
            start: 'top 72%',
            end: 'bottom 65%',
            scrub: 0.5,
            invalidateOnRefresh: true,
          },
        }
      );
    }

    steps.forEach((step) => {
      ScrollTrigger.create({
        trigger: step,
        start: 'top 72%',
        onEnter: () => step.classList.add('is-lit'),
        onLeaveBack: () => step.classList.remove('is-lit'),
      });
    });
  }, spineWrap);
}

export function destroyAcademyMotion(): void {
  academyCtx?.revert();
  academyCtx = null;
}
