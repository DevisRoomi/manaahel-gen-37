import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ease, prefersReducedMotion } from './env';
import { startScroll, stopScroll } from './scroll';
import { isLocalEnv, LOCAL_KEYS, readLocalJson } from './cms-store';

gsap.registerPlugin(ScrollTrigger);

let membersCtx: gsap.Context | null = null;
let membersAbort: AbortController | null = null;

interface PublicMemberProfile {
  member_key: string;
  member_name: string;
  asal_daerah?: string | null;
  domisili_sekarang?: string | null;
  kesibukan_kategori?: string | null;
  kesibukan_label?: string | null;
  kesibukan_detail?: string | null;
  motto?: string | null;
  pesan_kesan?: string | null;
  kontak_wa?: string | null;
  sosmed?: string | null;
  foto_url?: string | null;
}

function normKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function safeImageUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return trimmed;
  return /^(https?:\/\/|\/)/i.test(trimmed) ? trimmed : '';
}

function formatWaLink(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 16) return null;
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`;
  return `https://wa.me/${normalized}`;
}

function formatSosmedLink(raw: string): { href: string; label: string } | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) {
    const isLinkedIn = s.toLowerCase().includes('linkedin.com');
    return { href: s, label: isLinkedIn ? 'LinkedIn' : 'Sosmed' };
  }
  const handle = s.replace(/^@/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9._]{2,40}$/.test(handle)) return null;
  return { href: `https://www.instagram.com/${handle}/`, label: `@${handle}` };
}

/**
 * Interactive engine for the 203 Names Living Monolith on the Homepage:
 * - Scroll-driven staggered band entrance + subtle alternating horizontal parallax drift
 * - 3 real zoom scales (Zoom Out Overview, Editorial, Zoom In Focus)
 * - Optical depth-of-field hover/tap spotlight with neighbor falloff & floating Loupe bar
 * - Opt-in, admin-approved public member profile drawer (button beside "Lepas")
 */
export function initMembersWall(): void {
  const wall = document.querySelector<HTMLElement>('[data-members-wall]');
  if (!wall) return;

  membersCtx?.revert();
  membersAbort?.abort();
  membersAbort = new AbortController();
  const { signal } = membersAbort;

  const bands = Array.from(wall.querySelectorAll<HTMLElement>('[data-member-band]'));
  const chips = Array.from(wall.querySelectorAll<HTMLButtonElement>('[data-member-chip]'));
  const zoomBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-zoom-btn]'));
  const searchInput = document.querySelector<HTMLInputElement>('[data-member-search]');
  const countEl = document.querySelector<HTMLElement>('[data-member-count]');
  const emptyEl = document.querySelector<HTMLElement>('[data-member-empty]');
  const loupe = document.querySelector<HTMLElement>('[data-member-loupe]');
  const loupeName = document.querySelector<HTMLElement>('[data-loupe-name]');
  const loupeProfileBtn = document.querySelector<HTMLButtonElement>('[data-loupe-profile]');
  const loupeClear = document.querySelector<HTMLButtonElement>('[data-loupe-clear]');

  const backdrop = document.querySelector<HTMLElement>('[data-profile-backdrop]');
  const drawer = document.getElementById('member-profile-drawer');

  const defaultLoupeText = 'Arahkan atau sentuh nama';
  const profilesMap = new Map<string, PublicMemberProfile>();

  let pinnedChip: HTMLButtonElement | null = null;
  let activeHoverChip: HTMLButtonElement | null = null;
  let activeLoupeProfile: PublicMemberProfile | null = null;
  let lastTrigger: HTMLElement | null = null;

  const clearNeighbors = () => {
    chips.forEach((c) => c.classList.remove('is-focused', 'is-neighbor'));
  };

  const renderLoupe = (chip: HTMLButtonElement | null, isPinned: boolean) => {
    if (!loupe || !loupeName || !loupeClear) return;
    if (!chip) {
      loupe.classList.remove('is-active');
      loupeName.textContent = defaultLoupeText;
      loupeClear.hidden = true;
      if (loupeProfileBtn) loupeProfileBtn.hidden = true;
      activeLoupeProfile = null;
      return;
    }

    const name = chip.dataset.name || '';
    const profile = profilesMap.get(normKey(name)) || null;
    activeLoupeProfile = profile;
    loupe.classList.add('is-active');
    loupeName.textContent = name;
    loupeClear.hidden = !isPinned;
    if (loupeProfileBtn) loupeProfileBtn.hidden = !profile;
  };

  const highlightChip = (chip: HTMLButtonElement | null, isPinned = false) => {
    clearNeighbors();
    if (!chip) {
      wall.classList.remove('has-focus');
      renderLoupe(null, false);
      return;
    }

    wall.classList.add('has-focus');
    chip.classList.add('is-focused');

    const idx = chips.indexOf(chip);
    if (idx > 0) chips[idx - 1].classList.add('is-neighbor');
    if (idx >= 0 && idx < chips.length - 1) chips[idx + 1].classList.add('is-neighbor');

    renderLoupe(chip, isPinned);
  };

  // Profile Drawer helpers
  const closeProfile = () => {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.inert = true;
    backdrop?.classList.remove('is-open');
    startScroll();
    lastTrigger?.focus({ preventScroll: true });
  };

  const openProfile = (profile: PublicMemberProfile, trigger?: HTMLElement | null) => {
    if (!drawer) return;
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);

    const catEl = drawer.querySelector<HTMLElement>('[data-profile-cat]');
    const photoWrap = drawer.querySelector<HTMLElement>('[data-profile-photo-wrap]');
    const photoEl = drawer.querySelector<HTMLImageElement>('[data-profile-photo]');
    const nameEl = drawer.querySelector<HTMLElement>('[data-profile-name]');
    const factAsal = drawer.querySelector<HTMLElement>('[data-fact-asal]');
    const asalEl = drawer.querySelector<HTMLElement>('[data-profile-asal]');
    const factDom = drawer.querySelector<HTMLElement>('[data-fact-domisili]');
    const domEl = drawer.querySelector<HTMLElement>('[data-profile-domisili]');
    const factKes = drawer.querySelector<HTMLElement>('[data-fact-kesibukan]');
    const kesEl = drawer.querySelector<HTMLElement>('[data-profile-kesibukan]');
    const mottoEl = drawer.querySelector<HTMLElement>('[data-profile-motto]');
    const pesanWrap = drawer.querySelector<HTMLElement>('[data-profile-pesan-wrap]');
    const pesanEl = drawer.querySelector<HTMLElement>('[data-profile-pesan]');
    const linksWrap = drawer.querySelector<HTMLElement>('[data-profile-links]');
    const waLink = drawer.querySelector<HTMLAnchorElement>('[data-profile-wa]');
    const sosmedLink = drawer.querySelector<HTMLAnchorElement>('[data-profile-sosmed]');
    const scrollWrap = drawer.querySelector<HTMLElement>('[data-profile-scroll]');

    if (catEl) {
      catEl.textContent = (profile.kesibukan_label || 'ANGGOTA 3726').toUpperCase();
    }
    if (nameEl) nameEl.textContent = profile.member_name;

    const imgUrl = safeImageUrl(profile.foto_url);
    if (photoWrap && photoEl) {
      if (imgUrl) {
        photoEl.src = imgUrl;
        photoEl.alt = `Foto profil ${profile.member_name}`;
        photoWrap.hidden = false;
      } else {
        photoWrap.hidden = true;
        photoEl.src = '';
      }
    }

    if (factAsal && asalEl) {
      factAsal.hidden = !profile.asal_daerah;
      asalEl.textContent = profile.asal_daerah || '';
    }
    if (factDom && domEl) {
      const showDom = Boolean(
        profile.domisili_sekarang && profile.domisili_sekarang !== profile.asal_daerah
      );
      factDom.hidden = !showDom;
      domEl.textContent = showDom ? profile.domisili_sekarang || '' : '';
    }
    if (factKes && kesEl) {
      factKes.hidden = !profile.kesibukan_detail;
      kesEl.textContent = profile.kesibukan_detail || '';
    }
    if (mottoEl) {
      mottoEl.hidden = !profile.motto;
      mottoEl.textContent = profile.motto ? `“${profile.motto}”` : '';
    }
    if (pesanWrap && pesanEl) {
      pesanWrap.hidden = !profile.pesan_kesan;
      pesanEl.textContent = profile.pesan_kesan || '';
    }

    const waHref = profile.kontak_wa ? formatWaLink(profile.kontak_wa) : null;
    const smMeta = profile.sosmed ? formatSosmedLink(profile.sosmed) : null;
    if (waLink) {
      waLink.hidden = !waHref;
      if (waHref) waLink.href = waHref;
    }
    if (sosmedLink) {
      sosmedLink.hidden = !smMeta;
      if (smMeta) {
        sosmedLink.href = smMeta.href;
        sosmedLink.textContent = `${smMeta.label} ↗`;
      }
    }
    if (linksWrap) linksWrap.hidden = !waHref && !smMeta;

    drawer.inert = false;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('is-open');
    stopScroll();
    if (scrollWrap) scrollWrap.scrollTop = 0;
    drawer.querySelector<HTMLButtonElement>('[data-close-profile]')?.focus({ preventScroll: true });
  };

  loupeProfileBtn?.addEventListener(
    'click',
    () => {
      if (activeLoupeProfile) openProfile(activeLoupeProfile, loupeProfileBtn);
    },
    { signal }
  );
  drawer
    ?.querySelector<HTMLButtonElement>('[data-close-profile]')
    ?.addEventListener('click', closeProfile, { signal });
  backdrop?.addEventListener('click', closeProfile, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && drawer?.classList.contains('is-open')) {
        closeProfile();
      }
    },
    { signal }
  );

  // Hydrate approved opt-in public profiles silently
  const hydrateProfiles = async () => {
    let list: PublicMemberProfile[] = [];
    try {
      const res = await fetch('/api/profiles');
      if (res.ok) {
        const json = (await res.json()) as { profiles?: PublicMemberProfile[]; source?: string };
        if (Array.isArray(json.profiles) && json.profiles.length > 0) {
          list = json.profiles;
        }
      }
    } catch {
      // Fallback below on localhost preview only
    }

    if (!list.length && isLocalEnv()) {
      const localRows = readLocalJson<Array<Record<string, unknown>>>(LOCAL_KEYS.pendataanLocal, []);
      list = localRows
        .filter((r) => r.profile_status === 'approved' && Number(r.show_public) === 1)
        .map((r) => ({
          member_key: normKey(String(r.member_name || '')),
          member_name: String(r.member_name || ''),
          asal_daerah: String(r.asal_daerah || '') || null,
          domisili_sekarang: String(r.domisili_sekarang || '') || null,
          kesibukan_kategori: String(r.kesibukan_kategori || '') || null,
          kesibukan_label: String(r.kesibukan_kategori || 'Anggota 3726'),
          kesibukan_detail: String(r.kesibukan_detail || '') || null,
          motto: String(r.motto || '') || null,
          pesan_kesan: String(r.pesan_kesan || '') || null,
          kontak_wa: Number(r.show_wa) === 1 ? String(r.kontak_wa || '') || null : null,
          sosmed: Number(r.show_sosmed) === 1 ? String(r.sosmed || '') || null : null,
          foto_url: Number(r.show_photo) === 1 ? String(r.foto_url || '') || null : null,
        }));
    }

    profilesMap.clear();
    list.forEach((p) => {
      if (p.member_key) profilesMap.set(p.member_key, p);
    });

    chips.forEach((chip) => {
      const has = profilesMap.has(normKey(chip.dataset.name || ''));
      chip.classList.toggle('has-profile', has);
    });

    if (pinnedChip) renderLoupe(pinnedChip, true);
  };

  void hydrateProfiles();

  // Hover, Focus, and Pin interactions
  chips.forEach((chip) => {
    chip.addEventListener(
      'pointerenter',
      () => {
        activeHoverChip = chip;
        if (!pinnedChip) {
          highlightChip(chip, false);
        } else {
          renderLoupe(chip, true);
        }
      },
      { signal }
    );

    chip.addEventListener(
      'focus',
      () => {
        if (!pinnedChip) highlightChip(chip, false);
      },
      { signal }
    );

    chip.addEventListener(
      'click',
      () => {
        if (pinnedChip === chip) {
          pinnedChip.classList.remove('is-pinned');
          pinnedChip = null;
          highlightChip(activeHoverChip, false);
        } else {
          pinnedChip?.classList.remove('is-pinned');
          pinnedChip = chip;
          chip.classList.add('is-pinned');
          highlightChip(chip, true);
        }
      },
      { signal }
    );
  });

  wall.addEventListener(
    'pointerleave',
    () => {
      activeHoverChip = null;
      if (pinnedChip) {
        highlightChip(pinnedChip, true);
      } else {
        highlightChip(null, false);
      }
    },
    { signal }
  );

  loupeClear?.addEventListener(
    'click',
    () => {
      if (pinnedChip) {
        pinnedChip.classList.remove('is-pinned');
        pinnedChip = null;
      }
      highlightChip(null, false);
    },
    { signal }
  );

  // 3-Stage Smooth Zoom Switcher (Zoom Out / Editorial / Zoom In)
  zoomBtns.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const mode = btn.dataset.zoomBtn || 'editorial';
        if (wall.dataset.zoom === mode) return;

        zoomBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });

        wall.dataset.zoom = mode;

        if (!prefersReducedMotion()) {
          gsap.fromTo(
            wall,
            { opacity: 0.72, scale: mode === 'overview' ? 1.03 : 0.97 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.55,
              ease: ease.out,
              clearProps: 'transform,opacity',
              onComplete: () => ScrollTrigger.refresh(),
            }
          );
        } else {
          ScrollTrigger.refresh();
        }
      },
      { signal }
    );
  });

  // Instant Spotlight Search
  let searchScrollTimer: number | undefined;
  searchInput?.addEventListener(
    'input',
    () => {
      const q = searchInput.value.trim().toLowerCase();
      window.clearTimeout(searchScrollTimer);

      if (!q) {
        wall.classList.remove('is-searching');
        chips.forEach((c) => c.classList.remove('is-match', 'is-dimmed'));
        if (countEl) {
          countEl.textContent = '';
          countEl.hidden = true;
        }
        if (emptyEl) emptyEl.hidden = true;
        if (!pinnedChip) highlightChip(null, false);
        return;
      }

      wall.classList.add('is-searching');
      let matchCount = 0;
      let firstMatch: HTMLButtonElement | null = null;

      for (const chip of chips) {
        const hit = (chip.dataset.search || '').includes(q);
        chip.classList.toggle('is-match', hit);
        chip.classList.toggle('is-dimmed', !hit);
        if (hit) {
          matchCount += 1;
          if (!firstMatch) firstMatch = chip;
        }
      }

      if (countEl) {
        countEl.textContent = `${matchCount} cocok`;
        countEl.hidden = false;
      }
      if (emptyEl) emptyEl.hidden = matchCount > 0;

      if (firstMatch) {
        renderLoupe(firstMatch, false);
        const targetMatch = firstMatch;
        if (q.length >= 2) {
          searchScrollTimer = window.setTimeout(() => {
            const rect = targetMatch.getBoundingClientRect();
            const inView = rect.top > 96 && rect.bottom < window.innerHeight - 96;
            if (!inView) {
              targetMatch.scrollIntoView({
                behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                block: 'center',
              });
            }
          }, 240);
        }
      } else {
        renderLoupe(null, false);
      }
    },
    { signal }
  );

  // Scroll Choreography
  if (prefersReducedMotion()) return;

  membersCtx = gsap.context(() => {
    gsap.fromTo(
      bands,
      { y: 30, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.95,
        stagger: 0.065,
        ease: ease.out,
        scrollTrigger: {
          trigger: wall,
          start: 'top 84%',
          once: true,
        },
      }
    );

    bands.forEach((band) => {
      const dir = Number(band.dataset.bandDir || 1);
      gsap.fromTo(
        band,
        { xPercent: -1.6 * dir },
        {
          xPercent: 1.6 * dir,
          ease: 'none',
          scrollTrigger: {
            trigger: wall,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.85,
            invalidateOnRefresh: true,
          },
        }
      );
    });
  }, wall);
}
