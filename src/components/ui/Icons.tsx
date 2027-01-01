import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
});

export const IconSun: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size)} className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const IconRoutine: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size)} className={className}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4.5" />
  </svg>
);

export const IconChart: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M5 18V12M12 18V7M19 18v-9" />
    <path d="M3.5 18.5h17" />
  </svg>
);

export const IconUser: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg {...baseProps(size)} className={className}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5.5 19.5c1.5-3.2 4-4.5 6.5-4.5s5 1.3 6.5 4.5" />
  </svg>
);

export const IconAward: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <circle cx="12" cy="9" r="5" />
    <path d="M9 13.5l-1.2 6.5 4.2-2.2 4.2 2.2-1.2-6.5" />
  </svg>
);

export const IconSparkle: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M12 3.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z" />
  </svg>
);

export const IconLeaf: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M19.5 4.5c-8.5 0-14 4.2-14 11.5 0 1 .2 2 .5 2.5.5.3 1.5.5 2.5.5 7.3 0 11.5-5.5 11.5-14v-.5z" />
    <path d="M5.5 18.5L14 10" />
  </svg>
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M9.5 6.5l5.5 5.5-5.5 5.5" />
  </svg>
);

export const IconChevronLeft: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M14.5 6.5L9 12l5.5 5.5" />
  </svg>
);

export const IconMoon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M19 14.2A7.5 7.5 0 0 1 9.8 5a7.5 7.5 0 1 0 9.2 9.2z" />
  </svg>
);

export const IconBell: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </svg>
);

export const IconDatabase: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <ellipse cx="12" cy="6" rx="7" ry="2.8" />
    <path d="M5 6v6c0 1.55 3.1 2.8 7 2.8s7-1.25 7-2.8V6" />
    <path d="M5 12v6c0 1.55 3.1 2.8 7 2.8s7-1.25 7-2.8v-6" />
  </svg>
);

export const IconClipboard: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <rect x="6" y="5" width="12" height="15" rx="3" />
    <path d="M9.5 5V3.5h5V5M9.5 11h5M9.5 15h3.5" />
  </svg>
);

export const IconSwap: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M17 8H7m0 0l3-3M7 8l3 3M7 16h10m0 0l-3-3m3 3l-3 3" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size)} className={className} strokeWidth={2.3}>
    <path d="M5.5 12.5l4.2 4.2L18.5 7.5" />
  </svg>
);

export const IconFlame: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size)} className={className}>
    <path d="M12.2 3.5c.8 3.2-1.8 4.4-2.2 6.8-.3 1.7.9 3.2 2.4 3.2 1.8 0 3.1-1.5 2.8-3.6 2.1 1.6 3.3 3.9 2.8 6.4-.6 2.9-3.1 4.7-6 4.7-3.6 0-6.2-2.7-6-6.2.2-4.2 3.6-6.9 6.2-11.3z" />
  </svg>
);
