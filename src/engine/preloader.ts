import { gsap } from 'gsap';
import { ease, prefersReducedMotion } from './env';
import { startScroll, stopScroll } from './scroll';

let activeTl: gsap.core.Timeline | null = null;

interface PreloaderOptions {
  onCurtainLift?: () => void;
  onComplete?: () => void;
}

/**
 * Choreographs the signature Kufic calligraphy stroke-draw preloader:
 * - Zero percentage counters or loading bar clutter.
 * - Multi-stroke vector SVG draws right-to-left like an architectural reed pen.
 * - Diamond finials & Nun nuqtah click into place at the beat each stroke completes.
 * - Clean vertical architectural curtain lift handing directly into the Hero intro.
 */
export function runPreloader(options: PreloaderOptions = {}): void {
  const root = document.getElementById('preloader');
  if (!root || prefersReducedMotion()) {
    document.documentElement.classList.add('is-loaded');
    if (root) root.setAttribute('aria-hidden', 'true');
    options.onCurtainLift?.();
    options.onComplete?.();
    return;
  }

  activeTl?.kill();
  stopScroll();

  root.removeAttribute('aria-hidden');
  document.documentElement.classList.remove('is-loaded');

  const stage = root.querySelector<HTMLElement>('[data-preloader-stage]');
  const svgWrap = root.querySelector<HTMLElement>('[data-kufi-wrap]');
  const wordmark = root.querySelector<HTMLElement>('[data-preloader-wordmark]');
  const subline = root.querySelector<HTMLElement>('[data-preloader-sub]');
  const strokes = Array.from(root.querySelectorAll<SVGPathElement>('.kufi-stroke')).sort(
    (a, b) => Number(a.dataset.order || 0) - Number(b.dataset.order || 0)
  );
  const diamonds = Array.from(root.querySelectorAll<SVGPolygonElement>('.kufi-diamond'));

  // Prepare every stroke length before revealing SVG (zero frame-0 flash)
  strokes.forEach((path) => {
    const len = Math.ceil(path.getTotalLength()) + 2;
    gsap.set(path, {
      strokeDasharray: len,
      strokeDashoffset: len,
    });
  });

  diamonds.forEach((poly) => {
    gsap.set(poly, {
      scale: 0,
      opacity: 0,
      transformOrigin: '50% 50%',
      transformBox: 'fill-box',
    });
  });

  gsap.set(root, {
    display: 'grid',
    autoAlpha: 1,
    clipPath: 'inset(0% 0% 0% 0%)',
  });
  if (stage) gsap.set(stage, { autoAlpha: 1, y: 0, scale: 1 });
  if (svgWrap) gsap.set(svgWrap, { opacity: 0, scale: 0.96 });
  if (wordmark) gsap.set(wordmark, { yPercent: 110, opacity: 0 });
  if (subline) gsap.set(subline, { yPercent: 110, opacity: 0 });

  let handoffFired = false;
  const fireHandoff = () => {
    if (handoffFired) return;
    handoffFired = true;
    document.documentElement.classList.add('is-loaded');
    options.onCurtainLift?.();
  };

  const tl = gsap.timeline({
    defaults: { overwrite: 'auto' },
    onComplete: () => {
      gsap.set(root, { autoAlpha: 0 });
      root.setAttribute('aria-hidden', 'true');
      startScroll();
      options.onComplete?.();
    },
  });

  // 1. Quiet entrance of the Kufic stage
  if (svgWrap) {
    tl.to(svgWrap, { opacity: 1, scale: 1, duration: 0.28, ease: ease.soft }, 0.04);
  }

  // 2. Calligraphic stroke-by-stroke draw (right-to-left Arabic sequence)
  // Order 1: Mim loop, 2: Nun tooth, 3: Tall Alif spire, 4: Ha concentric spiral + middle spire, 5: Far-left Lam arm
  const timings = [
    { start: 0.08, dur: 0.42 }, // 1. Mim
    { start: 0.36, dur: 0.28 }, // 2. Nun
    { start: 0.54, dur: 0.54 }, // 3. Tall Alif spire
    { start: 0.72, dur: 0.86 }, // 4. Ha spiral + middle spire (longest stroke)
    { start: 1.18, dur: 0.44 }, // 5. Outer Lam arm
  ];

  strokes.forEach((path, idx) => {
    const slot = timings[idx] ?? { start: 0.1 + idx * 0.22, dur: 0.45 };
    tl.to(
      path,
      {
        strokeDashoffset: 0,
        duration: slot.dur,
        ease: ease.draw,
      },
      slot.start
    );
  });

  // Pop the 3 architectural diamond dots right as their respective strokes arrive
  const diamondByOrder = (order: string) =>
    diamonds.find((d) => d.dataset.order === order);

  const nunDot = diamondByOrder('2');
  const tallFinial = diamondByOrder('3');
  const midFinial = diamondByOrder('4');

  if (nunDot) {
    tl.to(nunDot, { scale: 1, opacity: 1, duration: 0.26, ease: 'back.out(2.2)' }, 0.6);
  }
  if (tallFinial) {
    tl.to(tallFinial, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(2.0)' }, 1.04);
  }
  if (midFinial) {
    tl.to(midFinial, { scale: 1, opacity: 1, duration: 0.28, ease: 'back.out(2.0)' }, 1.52);
  }

  // 3. Minimal wordmark "M N H L ." & "37 · 2026" settle cleanly below emblem
  if (wordmark) {
    tl.to(wordmark, { yPercent: 0, opacity: 1, duration: 0.52, ease: ease.out }, 1.32);
  }
  if (subline) {
    tl.to(subline, { yPercent: 0, opacity: 1, duration: 0.46, ease: ease.out }, 1.44);
  }

  // 4. Calm editorial beat, then emblem lifts and obsidian curtain parts seamlessly into Hero
  if (stage) {
    tl.to(stage, { y: -22, autoAlpha: 0, duration: 0.38, ease: 'power2.in' }, 1.98);
  }

  tl.call(fireHandoff, [], 2.08);

  tl.to(
    root,
    {
      clipPath: 'inset(0% 0% 100% 0%)',
      duration: 0.72,
      ease: ease.inOut,
    },
    2.04
  );

  activeTl = tl;
}
