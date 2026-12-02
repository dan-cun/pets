import type { CabinetIcon, PetSpecies } from './data';

type IconProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

export function PawIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)} fill="currentColor" stroke="none">
      <ellipse cx="7" cy="7.4" rx="1.9" ry="2.4" />
      <ellipse cx="12" cy="6" rx="1.9" ry="2.5" />
      <ellipse cx="17" cy="7.4" rx="1.9" ry="2.4" />
      <path d="M12 10.2c3.2 0 5.4 2 5.4 4.4 0 2-1.7 3.4-3.6 3.1-1.1-.2-2-.2-3.1 0-1.9.3-3.6-1.1-3.6-3.1 0-2.4 2.2-4.4 4.9-4.4Z" />
    </svg>
  );
}

export function FoodBagIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6.5 8.5h11l1 11.2a1 1 0 0 1-1 1.1H6.5a1 1 0 0 1-1-1.1l1-11.2Z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
      <circle cx="10.4" cy="14.6" r="1" fill="currentColor" stroke="none" />
      <circle cx="13.8" cy="14.6" r="1" fill="currentColor" stroke="none" />
      <path d="M10.3 17.6c.5.5 1 .7 1.7.7s1.2-.2 1.7-.7" />
    </svg>
  );
}

export function FishIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3.2 12.2c2.8-3.4 6-5 9.4-5 2.8 0 5 1.4 6.8 4.2-1.8 2.8-4 4.2-6.8 4.2-3.4 0-6.6-1.6-9.4-3.4Z" />
      <path d="M19.4 11.4 22 8.8v6.8l-2.6-2.6" />
      <circle cx="8.2" cy="11.2" r="0.9" fill="currentColor" stroke="none" />
      <path d="M12.2 14.2c1.2-.3 2.4-1 3.4-2.2" />
    </svg>
  );
}

export function LitterIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 12.5h16l-1.7 7a1.4 1.4 0 0 1-1.4 1.1H7.1a1.4 1.4 0 0 1-1.4-1.1L4 12.5Z" />
      <path d="M5.4 12.5c.6-3 3.1-5.1 6.6-5.1s6 2.1 6.6 5.1" />
      <path d="M9.4 9.4 14 4.2" />
      <path d="M13.2 3.4h3.4v3.4" />
      <path d="M8.2 16.4h.1M12 16.4h.1M15.8 16.4h.1" strokeWidth="2.2" />
    </svg>
  );
}

export function PillIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3.6" y="9.6" width="16.8" height="7.2" rx="3.6" transform="rotate(-32 12 13.2)" />
      <path d="M9.4 9.2 14.7 17.1" />
      <path d="M6.2 6.4c-.8-.8-.8-2 0-2.8M9.2 5.6c-.8-.8-.8-2 0-2.8" />
    </svg>
  );
}

export function CalendarIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M4 9.5h16M8.5 3.5v4M15.5 3.5v4" />
      <path d="M8 13h.1M12 13h.1M16 13h.1M8 16.6h.1M12 16.6h.1" strokeWidth="2" />
    </svg>
  );
}

export function BallIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12.4" r="7.6" />
      <path d="M5.2 8.8c4 .6 6.4 3.7 6.4 10.8M18.6 8.4c-3.8.8-6 3.7-6 10.8M4.8 14.8c4.4-2 9.2-2 14.4 0" />
    </svg>
  );
}

export function SyringeIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m14.2 4.2 5.6 5.6M16.4 2l5.6 5.6" />
      <path d="m4.2 19.8 1.1-3.9 9.1-9.1 4.8 4.8-9.1 9.1-3.9 1.1Z" />
      <path d="m8.8 12.4 3 3M10.8 10.4l3 3M7.6 16.4l1.6-1.6" />
    </svg>
  );
}

export function DewormIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 17.6c2.3 0 2.3-2.6 0-2.6s-2.3-2.6 0-2.6 2.3-2.6 0-2.6-2.3-2.6 0-2.6" />
      <path d="M10 17.6c2.3 0 2.3-2.6 0-2.6s-2.3-2.6 0-2.6 2.3-2.6 0-2.6-2.3-2.6 0-2.6" />
      <path d="M15 17.6c2.3 0 2.3-2.6 0-2.6s-2.3-2.6 0-2.6 2.3-2.6 0-2.6" />
    </svg>
  );
}

export function CabinetGlyph({ name, size = 22, className }: { name: CabinetIcon } & IconProps) {
  const map = {
    paw: PawIcon,
    food: FoodBagIcon,
    fish: FishIcon,
    litter: LitterIcon,
    pill: PillIcon,
    calendar: CalendarIcon,
    ball: BallIcon,
    syringe: SyringeIcon,
    deworm: DewormIcon,
  } as const;
  const Glyph = map[name];
  return <Glyph size={size} className={className} />;
}

export function GearIcon({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M19.2 13.6a7.7 7.7 0 0 0 0-3.2l2-1.5-2-3.4-2.3 1a7.8 7.8 0 0 0-2.8-1.6L13.8 2h-3.9l-.4 2.9a7.8 7.8 0 0 0-2.8 1.6l-2.4-1-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3.2l-2 1.5 2 3.4 2.4-1a7.8 7.8 0 0 0 2.8 1.6l.4 2.9h3.9l.4-2.9a7.8 7.8 0 0 0 2.8-1.6l2.3 1 2-3.4-2-1.5Z" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={2}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={2}>
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}

export function CloseIcon({ size = 20, className }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={2}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function PlusIcon({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={2}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckCircleIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.2 2.7 2.7L16.4 9" />
    </svg>
  );
}

export function AlertIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3.4 21 20H3L12 3.4Z" />
      <path d="M12 9.4v4.4M12 16.6v.1" strokeWidth={2.2} />
    </svg>
  );
}

export function AlarmIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="13.2" r="7.2" />
      <path d="M12 9.4v4l2.5 1.7" />
      <path d="M5.2 4.4 3 6.6M18.8 4.4 21 6.6" />
      <path d="M4.6 20.2h2M17.4 20.2h2" />
    </svg>
  );
}

export function LightbulbIcon({ size = 22, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M9.2 17.6h5.6M10 20.6h4" />
      <path d="M8.4 14.6a6 6 0 1 1 7.2 0c-.7.5-1.1 1.2-1.2 2.2H9.6c-.1-1-.5-1.7-1.2-2.2Z" />
      <path d="M12 1.8V.6M4.4 4.2 3.5 3.3M19.6 4.2l.9-.9M2.2 11.4H1M23 11.4h-1.2" />
    </svg>
  );
}

export function SparkleIcon({ size = 30, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="spark-gradient" x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="0.45" stopColor="#F472B6" />
          <stop offset="0.75" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#34D399" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.8c1.5 5.1 3.9 7.5 9 9-5.1 1.5-7.5 3.9-9 9-1.5-5.1-3.9-7.5-9-9 5.1-1.5 7.5-3.9 9-9Z"
        fill="url(#spark-gradient)"
      />
      <path
        d="M25.2 19.6c.7 2.4 1.9 3.6 4.3 4.3-2.4.7-3.6 1.9-4.3 4.3-.7-2.4-1.9-3.6-4.3-4.3 2.4-.7 3.6-1.9 4.3-4.3Z"
        fill="url(#spark-gradient)"
        opacity=".8"
      />
    </svg>
  );
}

export function CatAvatar({ size = 52, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M13 26 12 11l14 7h12l14-7-1 15" fill="#B7A99A" />
      <path d="M13 26 12 11l14 7h12l14-7-1 15" fill="none" stroke="#6F6256" strokeWidth="1.4" strokeLinejoin="round" />
      <ellipse cx="32" cy="37" rx="21" ry="19" fill="#F3ECE3" />
      <path d="M14 30c2 8 5 12 9 14M50 30c-2 8-5 12-9 14" fill="none" stroke="#B7A99A" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 20v9M32 19v10M40 20v9" stroke="#B7A99A" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="24" cy="38" r="2.6" fill="#3B342C" />
      <circle cx="40" cy="38" r="2.6" fill="#3B342C" />
      <circle cx="23" cy="37" r="0.8" fill="#fff" />
      <circle cx="39" cy="37" r="0.8" fill="#fff" />
      <path d="M29 44c1 1 2 1.5 3 1.5s2-.5 3-1.5M32 42v2" fill="none" stroke="#6F6256" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8 40h8M8 44h7M48 40h8M49 44h7" stroke="#B7A99A" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M25 49c2 2 4.5 3 7 3s5-1 7-3" fill="none" stroke="#E4A0A8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function DogAvatar({ size = 52, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M14 24c-5 1-6 9-4 15 2 5 5 6 8 4l3-12" fill="#E7D2BB" stroke="#8B745C" strokeWidth="1.3" />
      <path d="M50 24c5 1 6 9 4 15-2 5-5 6-8 4l-3-12" fill="#E7D2BB" stroke="#8B745C" strokeWidth="1.3" />
      <ellipse cx="32" cy="36" rx="19" ry="18" fill="#FAF5EC" />
      <path d="M20 20c2-2 4-3 6-3M44 20c-2-2-4-3-6-3" stroke="#D9C5AF" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="25" cy="36" r="2.7" fill="#3B342C" />
      <circle cx="39" cy="36" r="2.7" fill="#3B342C" />
      <circle cx="24" cy="35" r="0.8" fill="#fff" />
      <circle cx="38" cy="35" r="0.8" fill="#fff" />
      <ellipse cx="32" cy="43" rx="3.4" ry="2.6" fill="#6F6256" />
      <path d="M32 46v2M28.5 49c1.2 1.4 2.4 2 3.5 2s2.3-.6 3.5-2" fill="none" stroke="#6F6256" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M18 42c-2 1-3 2.5-3 4M46 42c2 1 3 2.5 3 4" stroke="#D9C5AF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PetAvatar({ species, size = 52, className }: { species: PetSpecies } & IconProps) {
  return species === 'cat' ? <CatAvatar size={size} className={className} /> : <DogAvatar size={size} className={className} />;
}

export function MascotPeek({ className }: { className?: string }) {
  return (
    <svg width="132" height="88" viewBox="0 0 132 88" className={className} aria-hidden>
      <path d="M30 38 25 8l25 16h32L107 8l-5 30" fill="#B7A99A" />
      <path d="M30 38 25 8l25 16h32L107 8l-5 30" fill="none" stroke="#6F6256" strokeWidth="1.5" strokeLinejoin="round" />
      <ellipse cx="66" cy="70" rx="41" ry="32" fill="#F3ECE3" />
      <path d="M34 52c4 14 10 22 18 26M98 52c-4 14-10 22-18 26" fill="none" stroke="#C9BBAA" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 30v16M66 27v18M82 30v16" stroke="#B7A99A" strokeWidth="3" strokeLinecap="round" />
      <circle cx="51" cy="70" r="4.4" fill="#3B342C" />
      <circle cx="81" cy="70" r="4.4" fill="#3B342C" />
      <circle cx="49.5" cy="68.5" r="1.3" fill="#fff" />
      <circle cx="79.5" cy="68.5" r="1.3" fill="#fff" />
      <path d="M60 78c2 4 4 6 6 6s4-2 6-6M66 77v5" fill="none" stroke="#6F6256" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 67h13M22 73h11M97 67h13M98 73h11" stroke="#C9BBAA" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M54 84c4 3 8 4 12 4s8-1 12-4" fill="none" stroke="#E4A0A8" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
