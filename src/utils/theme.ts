import type { AccentColor, ProviderId } from '../types/chat';

export interface AccentStyleSet {
  label: string;
  description: string;
  swatches: [string, string, string];
  swatchClass: string;
  primaryButton: string;
  userBubble: string;
  activeBorder: string;
  activeText: string;
  softBg: string;
  ringFocus: string;
  ambientCanvasLight: string;
  ambientCanvasDark: string;
  avatarRing: string;
  waveGradient: string;
}

export const ACCENT_STYLES: Record<AccentColor, AccentStyleSet> = {
  aurora: {
    label: 'Aurora',
    description: 'Índigo, violeta y cian',
    swatches: ['#4f46e5', '#7c3aed', '#06b6d4'],
    swatchClass: 'bg-gradient-to-tr from-indigo-600 via-violet-600 to-cyan-500',
    primaryButton:
      'bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 hover:from-indigo-700 hover:via-violet-700 hover:to-cyan-700 text-white shadow-sm focus-visible:ring-indigo-500',
    userBubble:
      'bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white shadow-sm',
    activeBorder: 'border-indigo-500 dark:border-indigo-400',
    activeText: 'text-indigo-600 dark:text-indigo-400',
    softBg: 'bg-indigo-50/90 dark:bg-indigo-950/45',
    ringFocus: 'focus-visible:ring-indigo-500',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(6,182,212,0.12),_transparent_55%)] bg-slate-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.18),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(6,182,212,0.14),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-indigo-500/40 dark:ring-cyan-400/40',
    waveGradient: 'bg-gradient-to-t from-indigo-600 via-violet-500 to-cyan-400',
  },
  selva: {
    label: 'Selva',
    description: 'Esmeralda, turquesa y menta',
    swatches: ['#059669', '#0d9488', '#84cc16'],
    swatchClass: 'bg-gradient-to-tr from-emerald-600 via-teal-500 to-lime-500',
    primaryButton:
      'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-700 hover:via-teal-700 hover:to-cyan-700 text-white shadow-sm focus-visible:ring-emerald-500',
    userBubble:
      'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white shadow-sm',
    activeBorder: 'border-emerald-500 dark:border-emerald-400',
    activeText: 'text-emerald-700 dark:text-emerald-400',
    softBg: 'bg-emerald-50/90 dark:bg-emerald-950/45',
    ringFocus: 'focus-visible:ring-emerald-500',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(16,185,129,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(20,184,166,0.13),_transparent_55%)] bg-slate-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(16,185,129,0.16),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(6,182,212,0.14),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-emerald-500/40 dark:ring-teal-400/40',
    waveGradient: 'bg-gradient-to-t from-emerald-600 via-teal-500 to-lime-400',
  },
  atardecer: {
    label: 'Atardecer',
    description: 'Coral, naranja y ámbar',
    swatches: ['#e11d48', '#f97316', '#f59e0b'],
    swatchClass: 'bg-gradient-to-tr from-rose-600 via-orange-500 to-amber-400',
    primaryButton:
      'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 hover:from-rose-700 hover:via-orange-600 hover:to-amber-600 text-white shadow-sm focus-visible:ring-orange-500',
    userBubble:
      'bg-gradient-to-br from-rose-600 via-orange-600 to-amber-600 text-white shadow-sm',
    activeBorder: 'border-orange-500 dark:border-amber-400',
    activeText: 'text-orange-700 dark:text-amber-400',
    softBg: 'bg-orange-50/90 dark:bg-orange-950/40',
    ringFocus: 'focus-visible:ring-orange-500',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(249,115,22,0.13),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(225,29,72,0.11),_transparent_55%)] bg-stone-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(249,115,22,0.15),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(225,29,72,0.13),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-orange-500/40 dark:ring-amber-400/40',
    waveGradient: 'bg-gradient-to-t from-rose-600 via-orange-500 to-amber-400',
  },
  oceano: {
    label: 'Océano',
    description: 'Cobalto, cielo y aguamarina',
    swatches: ['#2563eb', '#0284c7', '#14b8a6'],
    swatchClass: 'bg-gradient-to-tr from-blue-600 via-sky-500 to-teal-400',
    primaryButton:
      'bg-gradient-to-r from-blue-600 via-sky-600 to-teal-600 hover:from-blue-700 hover:via-sky-700 hover:to-teal-700 text-white shadow-sm focus-visible:ring-sky-500',
    userBubble:
      'bg-gradient-to-br from-blue-600 via-sky-600 to-cyan-600 text-white shadow-sm',
    activeBorder: 'border-sky-500 dark:border-sky-400',
    activeText: 'text-sky-700 dark:text-sky-400',
    softBg: 'bg-sky-50/90 dark:bg-sky-950/45',
    ringFocus: 'focus-visible:ring-sky-500',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.13),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(20,184,166,0.12),_transparent_55%)] bg-slate-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.17),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(20,184,166,0.13),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-sky-500/40 dark:ring-teal-400/40',
    waveGradient: 'bg-gradient-to-t from-blue-600 via-sky-500 to-teal-400',
  },
  orquidea: {
    label: 'Orquídea',
    description: 'Magenta, ciruela y lavanda',
    swatches: ['#c026d3', '#9333ea', '#f43f5e'],
    swatchClass: 'bg-gradient-to-tr from-fuchsia-600 via-purple-600 to-rose-500',
    primaryButton:
      'bg-gradient-to-r from-fuchsia-600 via-purple-600 to-rose-600 hover:from-fuchsia-700 hover:via-purple-700 hover:to-rose-700 text-white shadow-sm focus-visible:ring-fuchsia-500',
    userBubble:
      'bg-gradient-to-br from-fuchsia-600 via-purple-600 to-rose-600 text-white shadow-sm',
    activeBorder: 'border-fuchsia-500 dark:border-fuchsia-400',
    activeText: 'text-fuchsia-700 dark:text-fuchsia-400',
    softBg: 'bg-fuchsia-50/90 dark:bg-fuchsia-950/40',
    ringFocus: 'focus-visible:ring-fuchsia-500',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(192,38,211,0.12),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(244,63,94,0.10),_transparent_55%)] bg-slate-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(192,38,211,0.16),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(244,63,94,0.12),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-fuchsia-500/40 dark:ring-rose-400/40',
    waveGradient: 'bg-gradient-to-t from-fuchsia-600 via-purple-500 to-rose-400',
  },
  editorial: {
    label: 'Terracota',
    description: 'Ámbar cálido, cobre y salvia',
    swatches: ['#b45309', '#d97706', '#0d9488'],
    swatchClass: 'bg-gradient-to-tr from-amber-700 via-orange-600 to-teal-600',
    primaryButton:
      'bg-gradient-to-r from-amber-700 via-orange-600 to-amber-600 hover:from-amber-800 hover:via-orange-700 hover:to-amber-700 text-white shadow-sm focus-visible:ring-amber-600',
    userBubble:
      'bg-gradient-to-br from-amber-700 via-orange-600 to-amber-600 text-white shadow-sm',
    activeBorder: 'border-amber-600 dark:border-amber-400',
    activeText: 'text-amber-700 dark:text-amber-400',
    softBg: 'bg-amber-50/90 dark:bg-amber-950/40',
    ringFocus: 'focus-visible:ring-amber-600',
    ambientCanvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(217,119,6,0.12),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(13,148,136,0.10),_transparent_55%)] bg-stone-50',
    ambientCanvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(217,119,6,0.14),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(13,148,136,0.12),_transparent_55%)] dark:bg-slate-950',
    avatarRing: 'ring-2 ring-amber-500/40 dark:ring-teal-400/40',
    waveGradient: 'bg-gradient-to-t from-amber-600 via-orange-500 to-teal-400',
  },
};

export interface ProviderVisualStyle {
  iconBg: string;
  textColor: string;
  accentGradient: string;
}

export const PROVIDER_VISUALS: Record<ProviderId, ProviderVisualStyle> = {
  builtin: {
    iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white',
    textColor: 'text-indigo-600 dark:text-indigo-400',
    accentGradient: 'from-indigo-500 to-violet-500',
  },
  ollama: {
    iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
    textColor: 'text-teal-600 dark:text-teal-400',
    accentGradient: 'from-teal-500 to-cyan-500',
  },
  hermes: {
    iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white',
    textColor: 'text-amber-600 dark:text-amber-400',
    accentGradient: 'from-amber-500 to-orange-500',
  },
  external: {
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    accentGradient: 'from-emerald-500 to-teal-500',
  },
};

export function normalizeAccentColor(raw: string | undefined): AccentColor {
  if (!raw) return 'aurora';
  if (raw in ACCENT_STYLES) return raw as AccentColor;
  switch (raw) {
    case 'indigo':
      return 'aurora';
    case 'emerald':
      return 'selva';
    case 'amber':
      return 'atardecer';
    case 'rose':
      return 'orquidea';
    case 'slate':
      return 'oceano';
    default:
      return 'aurora';
  }
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
