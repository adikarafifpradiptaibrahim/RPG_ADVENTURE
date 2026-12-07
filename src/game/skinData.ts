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
