import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './env';

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let tickerFn: ((time: number) => void) | null = null;

export function initScroll(): void {
  if (lenis || prefersReducedMotion()) return;

  lenis = new Lenis({
    lerp: 0.095,
    wheelMultiplier: 1,
    touchMultiplier: 1.15,
    anchors: true,
  });

  lenis.on('scroll', () => {
    ScrollTrigger.update();
  });

  tickerFn = (time: number) => {
    lenis?.raf(time * 1000);
  };

  gsap.ticker.add(tickerFn);
  gsap.ticker.lagSmoothing(0);
}

export function stopScroll(): void {
  document.body.classList.add('is-locked');
  lenis?.stop();
}

export function startScroll(): void {
  document.body.classList.remove('is-locked');
  lenis?.start();
  ScrollTrigger.refresh();
}

export function scrollToTarget(target: string | HTMLElement | number): void {
  if (lenis) {
    lenis.scrollTo(target, {
      duration: 1.35,
      easing: (t) => 1 - Math.pow(1 - t, 4),
    });
  } else if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: 'auto' });
  } else {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    el?.scrollIntoView({ behavior: 'auto' });
  }
}

export function destroyScroll(): void {
  if (tickerFn) {
    gsap.ticker.remove(tickerFn);
    tickerFn = null;
  }
  lenis?.destroy();
  lenis = null;
}
