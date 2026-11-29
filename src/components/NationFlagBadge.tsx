import React, { memo } from 'react';
import flagFrance from '../assets/images/flag_france_1795953197242.jpg';
import flagGermany from '../assets/images/flag_germany_1795953211632.jpg';
import flagItaly from '../assets/images/flag_italy_1795953198899.jpg';
import flagUk from '../assets/images/flag_uk_1795953198931.jpg';
import flagUssr from '../assets/images/flag_ussr_1795953198963.jpg';

const NATION_FLAG_ASSETS: Record<string, { src: string; imgScaleClass: string }> = {
  germany: { src: flagGermany, imgScaleClass: 'scale-[1.04]' },
  france: { src: flagFrance, imgScaleClass: 'scale-[1.04]' },
  uk: { src: flagUk, imgScaleClass: 'scale-[1.24]' },
  ussr: { src: flagUssr, imgScaleClass: 'scale-[1.04]' },
  italy: { src: flagItaly, imgScaleClass: 'scale-[1.22]' },
};

function renderStylizedSvgFlag(nationId: string): React.ReactNode | null {
  switch (nationId) {
    case 'poland':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="12" fill="#F8FAFC" />
          <rect y="12" width="36" height="12" fill="#DC143C" />
          <polygon points="18,6.5 22,12 18,17.5 14,12" fill="#B91C1C" stroke="#FBBF24" strokeWidth="1" />
          <circle cx="18" cy="12" r="2" fill="#FDE68A" />
        </svg>
      );
    case 'benelux':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="8" fill="#E67E22" />
          <rect y="8" width="36" height="8" fill="#F8FAFC" />
          <rect y="16" width="36" height="8" fill="#1D4ED8" />
          <rect x="13" y="8" width="10" height="8" fill="#0F172A" fillOpacity="0.18" />
          <polygon points="18,7 21.5,12 18,17 14.5,12" fill="#FBBF24" stroke="#78350F" strokeWidth="0.9" />
        </svg>
      );
    case 'yugoslavia':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="8" fill="#1E40AF" />
          <rect y="8" width="36" height="8" fill="#F8FAFC" />
          <rect y="16" width="36" height="8" fill="#DC2626" />
          <polygon
            points="18,7.2 19.3,10.7 23,10.7 20,12.8 21.1,16.4 18,14.2 14.9,16.4 16,12.8 13,10.7 16.7,10.7"
            fill="#DC2626"
            stroke="#FBBF24"
            strokeWidth="0.9"
          />
        </svg>
      );
    case 'spain':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="6" fill="#C8102E" />
          <rect y="6" width="36" height="12" fill="#F1BF00" />
          <rect y="18" width="36" height="6" fill="#C8102E" />
          <rect x="8" y="8.5" width="5.5" height="7" rx="1" fill="#991B1B" stroke="#78350F" strokeWidth="0.8" />
          <rect x="9.5" y="10" width="2.5" height="4" fill="#FDE68A" />
        </svg>
      );
    case 'portugal':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="14" height="24" fill="#046A38" />
          <rect x="14" width="22" height="24" fill="#DA291C" />
          <circle cx="14" cy="12" r="5" fill="#FACC15" stroke="#854D0E" strokeWidth="0.8" />
          <path d="M11.6,9.2 h4.8 v3.4 a2.4,2.4 0 0 1 -4.8,0 z" fill="#F8FAFC" stroke="#B91C1C" strokeWidth="0.9" />
          <circle cx="14" cy="11.8" r="1.1" fill="#1D4ED8" />
        </svg>
      );
    case 'nordic':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#005293" />
          <rect x="9" width="6" height="24" fill="#FACC15" />
          <rect y="9" width="36" height="6" fill="#FACC15" />
          <rect x="10.8" width="2.4" height="24" fill="#FDE047" />
          <rect y="10.8" width="36" height="2.4" fill="#FDE047" />
        </svg>
      );
    case 'finland':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#F8FAFC" />
          <rect x="10" width="5.5" height="24" fill="#003580" />
          <rect y="9.25" width="36" height="5.5" fill="#003580" />
        </svg>
      );
    case 'balkans':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="8" fill="#0F4C81" />
          <rect y="8" width="36" height="8" fill="#F59E0B" />
          <rect y="16" width="36" height="8" fill="#047857" />
          <polygon points="18,6.8 22.2,12 18,17.2 13.8,12" fill="#1E293B" stroke="#FDE68A" strokeWidth="1" />
          <circle cx="18" cy="12" r="1.8" fill="#FBBF24" />
        </svg>
      );
    case 'greece':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#0D5EAF" />
          <rect y="2.7" width="36" height="2.7" fill="#F8FAFC" />
          <rect y="8.1" width="36" height="2.7" fill="#F8FAFC" />
          <rect y="13.5" width="36" height="2.7" fill="#F8FAFC" />
          <rect y="18.9" width="36" height="2.7" fill="#F8FAFC" />
          <rect width="14.5" height="13.5" fill="#0D5EAF" />
          <rect x="5.8" width="2.9" height="13.5" fill="#F8FAFC" />
          <rect y="5.3" width="14.5" height="2.9" fill="#F8FAFC" />
        </svg>
      );
    case 'turkey':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#E30A17" />
          <circle cx="14.5" cy="12" r="5.6" fill="#F8FAFC" />
          <circle cx="16.1" cy="12" r="4.4" fill="#E30A17" />
          <polygon
            points="23.5,9.2 24.3,11.4 26.6,11.4 24.7,12.8 25.4,15 23.5,13.6 21.6,15 22.3,12.8 20.4,11.4 22.7,11.4"
            fill="#F8FAFC"
          />
        </svg>
      );
    case 'algeria':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="18" height="24" fill="#006633" />
          <rect x="18" width="18" height="24" fill="#F8FAFC" />
          <circle cx="18" cy="12" r="5.2" fill="#D21034" />
          <circle cx="19.6" cy="12" r="4.1" fill="#F8FAFC" />
          <path d="M18,7.9 A4.1,4.1 0 0 0 18,16.1 L18,7.9 Z" fill="#006633" opacity="0.2" />
          <polygon
            points="20.4,9.8 21.1,11.4 22.8,11.4 21.4,12.4 22,14 20.4,13 18.8,14 19.4,12.4 18,11.4 19.7,11.4"
            fill="#D21034"
          />
        </svg>
      );
    case 'morocco':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#C1272D" />
          <polygon
            points="18,6.2 19.5,10.8 24.3,10.8 20.4,13.6 21.9,18.2 18,15.3 14.1,18.2 15.6,13.6 11.7,10.8 16.5,10.8"
            fill="none"
            stroke="#006233"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'african_union':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#14532D" />
          <rect y="9" width="36" height="6" fill="#D97706" />
          <circle cx="18" cy="12" r="6.2" fill="#F8FAFC" stroke="#B45309" strokeWidth="1" />
          <circle cx="18" cy="12" r="4.2" fill="#15803D" />
          <polygon points="18,8.5 20.5,12 18,15.5 15.5,12" fill="#FDE047" />
        </svg>
      );
    case 'asian_pact':
      return (
        <svg viewBox="0 0 36 24" className="h-full w-full select-none" aria-hidden="true">
          <rect width="36" height="24" fill="#991B1B" />
          <polygon points="0,0 36,0 18,12" fill="#B45309" fillOpacity="0.65" />
          <circle cx="18" cy="12" r="6" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="0.9" />
          <polygon
            points="18,7 19.3,10.5 23,12 19.3,13.5 18,17 16.7,13.5 13,12 16.7,10.5"
            fill="#FEF3C7"
          />
        </svg>
      );
    default:
      return null;
  }
}

interface NationFlagBadgeProps {
  nationId?: string | null;
  flagCode?: string;
  name?: string;
  color?: string;
  borderColor?: string;
  sizeClass?: string;
  roundedClass?: string;
  textClass?: string;
  borderWidthClass?: string;
  className?: string;
}

export const NationFlagBadge: React.FC<NationFlagBadgeProps> = memo(
  ({
    nationId,
    flagCode,
    name,
    color = '#1E293B',
    borderColor = '#475569',
    sizeClass = 'h-8 w-8',
    roundedClass = 'rounded-lg',
    textClass = 'text-[11px] font-bold tracking-tight',
    borderWidthClass = 'border',
    className = '',
  }) => {
    const asset = nationId ? NATION_FLAG_ASSETS[nationId] : undefined;
    const svgFlag = !asset && nationId ? renderStylizedSvgFlag(nationId) : null;
    const label = flagCode || (nationId ? nationId.slice(0, 3).toUpperCase() : '?');

    if (asset) {
      return (
        <span
          className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-slate-950 shadow-inner ${sizeClass} ${roundedClass} ${borderWidthClass} ${className}`}
          style={{ borderColor }}
        >
          <img
            src={asset.src}
            alt={name || label}
            referrerPolicy="no-referrer"
            decoding="async"
            draggable={false}
            className={`h-full w-full object-cover select-none ${asset.imgScaleClass}`}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/15"
          />
        </span>
      );
    }

    if (svgFlag) {
      return (
        <span
          title={name || label}
          className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-slate-950 shadow-inner ${sizeClass} ${roundedClass} ${borderWidthClass} ${className}`}
          style={{ borderColor }}
        >
          {svgFlag}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-black/20 ring-1 ring-inset ring-white/15"
          />
        </span>
      );
    }

    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center text-white shadow-inner select-none ${sizeClass} ${roundedClass} ${borderWidthClass} ${textClass} ${className}`}
        style={{ backgroundColor: color, borderColor }}
      >
        {label}
      </span>
    );
  }
);
