export interface SiteCmsOverride {
  mottoArHero?: string;
  mottoIdHero?: string;
  mottoSourceHero?: string;
  mottoArIdentity?: string;
  mottoIdIdentity?: string;
  mottoArLegacy?: string;
  mottoIdLegacy?: string;
  institution?: string;
  location?: string;
  instagram?: string;
  academy?: string;
  drive?: string;
  nextcloud?: string;
}

export interface AcademyCurriculumOverride {
  title: string;
  meta: string;
  body: string;
}

export interface AcademyCmsOverride {
  lead?: string;
  mottoAr?: string;
  mottoRef?: string;
  curriculum?: AcademyCurriculumOverride[];
}

export interface MembersCmsOverride {
  add: string[];
  remove: string[];
}

export interface HiddenIdsOverride {
  gallery: string[];
  info: string[];
  market: string[];
  karya: string[];
}

export interface GalleryItemOverride {
  title?: string;
  location?: string;
  caption?: string;
  category?: string;
}

export interface CmsSettingsBundle {
  site?: SiteCmsOverride;
  academy?: AcademyCmsOverride;
  members?: MembersCmsOverride;
  hidden_ids?: HiddenIdsOverride;
  gallery_overrides?: Record<string, GalleryItemOverride>;
}

export const LOCAL_KEYS = {
  karyaPending: 'mnhl_karya_pending_v1',
  karyaEditTokens: 'mnhl_karya_edit_tokens_v1',
  pendataanLocal: 'mnhl_pendataan_local_v1',
  info: 'mnhl_admin_info_v1',
  market: 'mnhl_admin_market_v1',
  gallery: 'mnhl_admin_gallery_v1',
  cms: 'mnhl_cms_settings_v1',
} as const;

export function isLocalEnv(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  );
}

export function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocalJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchPublicCmsSettings(): Promise<CmsSettingsBundle> {
  const localSettings = isLocalEnv() ? readLocalJson<CmsSettingsBundle>(LOCAL_KEYS.cms, {}) : {};
  try {
    const res = await fetch('/api/cms');
    if (!res.ok) return localSettings;
    const data = (await res.json()) as { settings?: CmsSettingsBundle };
    return { ...localSettings, ...(data.settings || {}) };
  } catch {
    return localSettings;
  }
}

export async function fetchPublicList<T>(endpoint: string, localKey: string): Promise<T[]> {
  const localItems = isLocalEnv() ? readLocalJson<T[]>(localKey, []) : [];
  try {
    const res = await fetch(endpoint);
    if (!res.ok) return localItems;
    const data = (await res.json()) as { items?: T[] };
    return Array.isArray(data.items) && data.items.length ? data.items : localItems;
  } catch {
    return localItems;
  }
}
