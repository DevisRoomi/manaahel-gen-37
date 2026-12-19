let infoAbort: AbortController | null = null;

/**
 * Accessible smooth FAQ Accordion for /info (Fine Acts pattern).
 */
export function initInfo(): void {
  const root = document.querySelector<HTMLElement>('[data-faq-root]');
  if (!root) return;

  infoAbort?.abort();
  infoAbort = new AbortController();
  const { signal } = infoAbort;

  const triggers = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-faq-trigger]'));

  triggers.forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        const panelId = btn.getAttribute('aria-controls');
        const panel = panelId ? document.getElementById(panelId) : null;

        // Close siblings for crisp editorial focus
        triggers.forEach((other) => {
          if (other === btn) return;
          other.setAttribute('aria-expanded', 'false');
          const oid = other.getAttribute('aria-controls');
          const op = oid ? document.getElementById(oid) : null;
          op?.classList.remove('is-open');
          if (op) op.hidden = true;
        });

        btn.setAttribute('aria-expanded', String(!expanded));
        if (panel) {
          panel.hidden = expanded;
          panel.classList.toggle('is-open', !expanded);
        }
      },
      { signal }
    );
  });
}

export function destroyInfo(): void {
  infoAbort?.abort();
  infoAbort = null;
}
