import { CharacterClass, CharacterSkinDef, GenderType } from '../types/game';

/**
 * Katalog terpusat skin kosmetik karakter Eldoria.
 * Dirancang modular agar skin role/gender baru di masa depan dapat langsung didaftarkan di sini.
 */
export const CHARACTER_SKINS: CharacterSkinDef[] = [
  {
    id: 'alia_mage_female',
    name: 'Alia — Pengembara Pustaka',
    allowedClass: 'mage',
    allowedGender: 'female',
    price: 2500,
    description:
      'Skin kosmetik elegan bertema penyihir pengembara dengan topi jerami, ponco rumbai merah, gaun korset klasik, dan grimoire zamrud berkilau.',
    previewAccentHex: '#10b981',
    badgeLabel: 'Khusus Mage Wanita',
    hasSignatureWeapon: false,
  },
  {
    id: 'merlin_mage_male',
    name: 'Merlin — Pengelana Ajaib',
    allowedClass: 'mage',
    allowedGender: 'male',
    price: 2800,
    description:
      'Skin penyihir pengembara misterius dengan jubah bertudung, tas alkimia, dan tongkat sihir ungu berpermata khas sang pengelana.',
    previewAccentHex: '#a855f7',
    badgeLabel: 'Khusus Mage Pria',
    hasSignatureWeapon: true,
  },
  {
    id: 'asha_mage_male',
    name: 'Asha — Penjelajah Waktu',
    allowedClass: 'mage',
    allowedGender: 'male',
    price: 3000,
    description:
      'Skin kronomanser berbalut jubah penjelajah dimensi dan topi astronot temporal dengan tongkat kristal cyan berkilau.',
    previewAccentHex: '#06b6d4',
    badgeLabel: 'Khusus Mage Pria',
    hasSignatureWeapon: true,
  },
  {
    id: 'bernadette_rogue_female',
    name: 'Bernadette — Kapten Bintang',
    allowedClass: 'rogue',
    allowedGender: 'female',
    price: 2800,
    description:
      'Skin kapten pembela bintang berbalut mantel admiral ramping dengan rapier berpelindung emas berkilau di tangan kanan.',
    previewAccentHex: '#f59e0b',
    badgeLabel: 'Khusus Assassin Wanita',
    hasSignatureWeapon: true,
  },
  {
    id: 'dravon_warrior_male',
    name: 'Dravon — Panglima Bara',
    allowedClass: 'warrior',
    allowedGender: 'male',
    price: 3200,
    description:
      'Skin panglima perang legendaris berzirah bara gelap dengan jubah perang dan pedang besar obsidian-bara khasnya.',
    previewAccentHex: '#ef4444',
    badgeLabel: 'Khusus Knight Pria',
    hasSignatureWeapon: true,
  },
];

const SKIN_MAP: Record<string, CharacterSkinDef> = Object.fromEntries(
  CHARACTER_SKINS.map((skin) => [skin.id, skin])
);

export function getSkinById(skinId?: string | null): CharacterSkinDef | null {
  if (!skinId || typeof skinId !== 'string') return null;
  return SKIN_MAP[skinId] ?? null;
}

export function isSkinCompatibleWith(
  skinId: string | null | undefined,
  charClass: CharacterClass,
  gender: GenderType
): boolean {
  const skin = getSkinById(skinId);
  if (!skin) return false;
  return skin.allowedClass === charClass && skin.allowedGender === gender;
}

/**
 * Mengembalikan ID skin aktif jika kompatibel dengan role & gender,
 * atau null untuk fallback aman ke penampilan standar.
 */
export function resolveCompatibleSkinId(
  skinId: string | null | undefined,
  charClass: CharacterClass,
  gender: GenderType
): string | null {
  return isSkinCompatibleWith(skinId, charClass, gender) ? (skinId as string) : null;
}

export function getSkinsForClass(charClass: CharacterClass): CharacterSkinDef[] {
  return CHARACTER_SKINS.filter((skin) => skin.allowedClass === charClass);
}

export const GLOBAL_UNLOCK_ALL_SKINS_KEY = 'eldoria_unlock_all_skins_v1';
const globalSkinListeners = new Set<(enabled: boolean) => void>();

export function isGlobalUnlockAllSkinsEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(GLOBAL_UNLOCK_ALL_SKINS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setGlobalUnlockAllSkinsEnabled(enabled: boolean): boolean {
  const next = Boolean(enabled);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(GLOBAL_UNLOCK_ALL_SKINS_KEY, next ? 'true' : 'false');
    } catch { }
  }
  globalSkinListeners.forEach((cb) => {
    try {
      cb(next);
    } catch { }
  });
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('eldoria_unlock_all_skins_changed', { detail: next }));
    } catch { }
  }
  return next;
}

export function subscribeGlobalUnlockAllSkins(listener: (enabled: boolean) => void): () => void {
  globalSkinListeners.add(listener);
  return () => {
    globalSkinListeners.delete(listener);
  };
}

export function getAllSkinIds(): string[] {
  return CHARACTER_SKINS.map((s) => s.id);
}

export function isSkinUnlockedFor(
  skinId: string | null | undefined,
  roleUnlockedSkins?: string[] | null
): boolean {
  if (!skinId) return false;
  if (isGlobalUnlockAllSkinsEnabled()) return true;
  return Array.isArray(roleUnlockedSkins) && roleUnlockedSkins.includes(skinId);
}
