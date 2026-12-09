import React from 'react';

export type MapVectorIconKind =
  | 'crown'
  | 'shield'
  | 'lightning'
  | 'boss_titan'
  | 'boss_jarrus'
  | 'boss_dragon'
  | 'dome'
  | 'forest'
  | 'anchor'
  | 'pyramid'
  | 'ruins'
  | 'village'
  | 'mountain'
  | 'canyon'
  | 'oasis'
  | 'rock'
  | 'lighthouse'
  | 'pirate'
  | 'ocean'
  | 'boat'
  | 'pin';

export function resolveMapIconKind(idOrType?: string): MapVectorIconKind {
  const key = (idOrType || '').toLowerCase();
  if (key === 'boat' || key.includes('player_boat') || key.includes('caravel')) return 'boat';
  if (key.includes('astraea') || key === 'capital') return 'crown';
  if (key.includes('valkragor') || key.includes('fortund') || key.includes('drevon') || key.includes('ne_fortress') || key === 'fortress') return 'shield';
  if (key.includes('mage_tower') || key.includes('thunderpeak') || key === 'tower') return 'lightning';
  if (key.includes('kawah_boss') || key.includes('boss_crater') || key.includes('cacing_purba')) return 'boss_titan';
  if (key.includes('sandworm') || key.includes('jarrus')) return 'boss_jarrus';
  if (key.includes('caldera') || key.includes('dragon') || key.includes('naga')) return 'boss_dragon';
  if (key.includes('sultan') || key.includes('desert_village') || key.includes('solaria_village') || key === 'palace' || key.includes('gurun_solaria')) return 'dome';
  if (key.includes('mist_forest') || key.includes('hutan_kabut') || key.includes('elemrone') || key === 'forest') return 'forest';
  if (key.includes('harbor') || key.includes('pelabuhan') || key.includes('feeders')) return 'anchor';
  if (key.includes('pyramid') || key.includes('piramida')) return 'pyramid';
  if (key.includes('pirate') || key.includes('bajak')) return 'pirate';
  if (key.includes('abandoned') || key.includes('puing') || key === 'ruins') return 'ruins';
  if (key.includes('lighthouse') || key.includes('mercusuar') || key.includes('dalger')) return 'lighthouse';
  if (key.includes('danau_titan') || key.includes('titan') || key.includes('tulwind') || key === 'lake') return 'mountain';
  if (key.includes('canyon') || key.includes('kanyon')) return 'canyon';
  if (key.includes('oasis') || key.includes('oase')) return 'oasis';
  if (key.includes('moss') || key.includes('lumut') || key.includes('rocky_reef') || key.includes('karang') || key.includes('lamanglo') || key === 'valley') return 'rock';
  if (key.includes('ocean') || key.includes('pantai')) return 'ocean';
  if (key.includes('village') || key.includes('desa') || key.includes('cobblers')) return 'village';
  return 'pin';
}

interface MapVectorIconProps {
  kind: MapVectorIconKind;
  className?: string;
  color?: string;
}

export const MapVectorIcon: React.FC<MapVectorIconProps> = ({
  kind,
  className = 'w-4 h-4',
  color = 'currentColor',
}) => {
  switch (kind) {
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4L3 18z"
            fill={color}
            stroke="#fff7ed"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="4" y="19.2" width="16" height="2" rx="1" fill="#fff7ed" />
        </svg>
      );

    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 2.5L4.5 5.6v5.8c0 5 3.2 9.4 7.5 10.8 4.3-1.4 7.5-5.8 7.5-10.8V5.6L12 2.5z"
            fill={color}
            stroke="#f8fafc"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12 6.5v11M8.5 10.5h7" stroke="#f8fafc" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'lightning':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M13.5 2L5 13.5h6l-1.5 8.5L19 10.5h-6L13.5 2z"
            fill={color}
            stroke="#f5f3ff"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'boss_titan':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3c-4.4 0-7.5 3.1-7.5 7.2 0 2.6 1.3 4.7 3 5.8V19h9v-3c1.7-1.1 3-3.2 3-5.8C19.5 6.1 16.4 3 12 3z"
            fill={color}
            stroke="#fee2e2"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="9.2" cy="10.5" r="1.4" fill="#1c1917" />
          <circle cx="14.8" cy="10.5" r="1.4" fill="#1c1917" />
          <path d="M9.5 16.5v2.5M12 16.5v2.5M14.5 16.5v2.5" stroke="#1c1917" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'boss_jarrus':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 6l4.5 12M12 3.5l0 16M20 6l-4.5 12"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M4 6l4.5 12M12 3.5l0 16M20 6l-4.5 12"
            stroke="#fef3c7"
            strokeWidth="1.0"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="9.2" stroke={color} strokeWidth="1.3" strokeDasharray="3 2" />
        </svg>
      );

    case 'boss_dragon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3l3.2 4.4L20.5 5l-2.3 6.2 2.8 4.8-5.5 1.2L12 21l-3.5-3.8L3 16l2.8-4.8L3.5 5l5.3 2.4L12 3z"
            fill={color}
            stroke="#fef2f2"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M9.5 11.5l1.5 1.2M14.5 11.5L13 12.7" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'dome':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3v2" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M6.5 13c0-3.8 2.5-6.6 5.5-7.8 3 1.2 5.5 4 5.5 7.8H6.5z"
            fill={color}
            stroke="#fef3c7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M4 13h16v6.5H4V13z"
            fill={color}
            stroke="#fef3c7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M10.2 19.5v-3.2a1.8 1.8 0 0 1 3.6 0v3.2" fill="#1c1917" />
        </svg>
      );

    case 'forest':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3l-5.5 7h3l-4 6h13l-4-6h3L12 3z"
            fill={color}
            stroke="#dcfce7"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="10.8" y="16" width="2.4" height="5" fill="#78350f" />
        </svg>
      );

    case 'anchor':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="5.5" r="2.1" stroke={color} strokeWidth="1.8" />
          <path
            d="M12 7.6V19.5M8.5 10.5h7M5.5 14a6.5 6.5 0 0 0 13 0"
            stroke="#e0f2fe"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'pyramid':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 4L3 18.5h18L12 4z"
            fill={color}
            stroke="#fef9c3"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12 4v14.5" stroke="#92400e" strokeWidth="1.3" />
          <path d="M7 13.5h10M5.2 16h13.6" stroke="#fef9c3" strokeWidth="0.9" strokeOpacity="0.65" />
        </svg>
      );

    case 'ruins':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 19.5V8h3v3h2.5V6.5l3 2.5h2V11h3v8.5H5z"
            fill={color}
            stroke="#e2e8f0"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M10.5 19.5v-4.2a1.5 1.5 0 0 1 3 0v4.2" fill="#0f172a" />
        </svg>
      );

    case 'village':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 11.5L12 4.5l8.5 7H19v8H5v-8H3.5z"
            fill={color}
            stroke="#fef9c3"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="10" y="13.5" width="4" height="6" rx="0.6" fill="#1c1917" />
        </svg>
      );

    case 'mountain':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M2.5 18.5L9.5 6l4.2 6.8L16.5 9l5 9.5h-19z"
            fill={color}
            stroke="#f1f5f9"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M7.6 9.5l1.9 1.2 1.8-1.3" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'canyon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 19l3-11h4l1.5 5 2-6.5h4.5L21 19H3z"
            fill={color}
            stroke="#ffedd5"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M5.5 14h13" stroke="#ffedd5" strokeWidth="1" strokeOpacity="0.6" />
        </svg>
      );

    case 'oasis':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="17.5" rx="7.5" ry="2.6" fill="#2dd4bf" stroke="#ccfbf1" strokeWidth="1.2" />
          <path d="M12 16.5c0-4 1-7 2.5-9.5" stroke="#d97706" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M14.5 7c-2.8-1.2-5-.5-6.2 1.2M14.5 7c2.4-1.2 4.8-.3 5.8 1.5M14.5 7c-1-2.5 1-4 3-3.5"
            stroke="#4ade80"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'rock':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 18.5l2.5-8.5 5-4 5.5 3.2L20 18.5H4z"
            fill={color}
            stroke="#e2e8f0"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M8.5 10.5l3 2 3.5-1.5" stroke="#bbf7d0" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'lighthouse':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 20l1.4-11h3.2L15 20H9z"
            fill={color}
            stroke="#f8fafc"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="9.8" y="5.5" width="4.4" height="3.5" fill="#fde047" stroke="#f8fafc" strokeWidth="1.2" />
          <path d="M12 3l3 2.5H9L12 3z" fill="#ef4444" />
          <path d="M5 6.5l2.5.8M19 6.5l-2.5.8" stroke="#fef08a" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'pirate':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 4v16" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M7 5h11.5l-2.2 3.8 2.2 3.7H7V5z"
            fill={color}
            stroke="#fed7aa"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M10.5 7.5l3 2.8M13.5 7.5l-3 2.8" stroke="#fff7ed" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'ocean':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 10c2.2 0 2.8-2 5-2s2.8 2 5 2 2.8-2 5-2 2.8 2 3 2M3 15.5c2.2 0 2.8-2 5-2s2.8 2 5 2 2.8-2 5-2 2.8 2 3 2"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'boat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3L6 14h6V3z"
            fill={color}
            stroke="#f8fafc"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M13 6l5 8h-5V6z"
            fill="#e0f2fe"
            stroke="#f8fafc"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M3.5 16h17l-2.2 3.8H5.7L3.5 16z"
            fill="#92400e"
            stroke="#fde68a"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5a6.2 6.2 0 0 0-6.2 6.2c0 4.6 6.2 10.8 6.2 10.8s6.2-6.2 6.2-10.8A6.2 6.2 0 0 0 12 3.5z"
            fill={color}
            stroke="#fef3c7"
            strokeWidth="1.4"
          />
          <circle cx="12" cy="9.7" r="2.1" fill="#1c1917" />
        </svg>
      );
  }
};
