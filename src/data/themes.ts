export type ThemeId =
  | "midnight-cobalt"
  | "obsidian-sapphire"
  | "nordic-slate"
  | "graphite-mint"
  | "deep-teal-desk"
  | "ink-amber"
  | "abyssal-twilight"
  | "oled-carbon"
  | "warm-paper"
  | "crisp-studio";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  mode: "dark" | "light";
  description: string;
  swatches: {
    canvas: string;
    surface: string;
    text: string;
    accent: string;
  };
}

export const COLOR_THEMES: ThemeOption[] = [
  {
    id: "midnight-cobalt",
    name: "Midnight Cobalt",
    mode: "dark",
    description: "Deep dark-blue academic desk with crisp cobalt accents",
    swatches: { canvas: "#060A13", surface: "#0D1526", text: "#F8FAFC", accent: "#3B82F6" },
  },
  {
    id: "obsidian-sapphire",
    name: "Obsidian Sapphire",
    mode: "dark",
    description: "Ultra-deep navy canvas paired with sky cyan highlights",
    swatches: { canvas: "#040811", surface: "#0B1221", text: "#F1F5F9", accent: "#38BDF8" },
  },
  {
    id: "nordic-slate",
    name: "Nordic Slate",
    mode: "dark",
    description: "Balanced slate night theme with cool indigo focus tones",
    swatches: { canvas: "#0B0F19", surface: "#131A2A", text: "#E2E8F0", accent: "#6366F1" },
  },
  {
    id: "graphite-mint",
    name: "Graphite & Mint",
    mode: "dark",
    description: "Charcoal graphite surfaces with calm emerald-mint accents",
    swatches: { canvas: "#090B0E", surface: "#11161D", text: "#F3F4F6", accent: "#10B981" },
  },
  {
    id: "deep-teal-desk",
    name: "Deep Teal Desk",
    mode: "dark",
    description: "Low-glare abyssal teal workspace with crisp turquoise ink",
    swatches: { canvas: "#051014", surface: "#0A1A20", text: "#ECFDF5", accent: "#14B8A6" },
  },
  {
    id: "ink-amber",
    name: "Ink & Amber",
    mode: "dark",
    description: "Warm dark ink canvas with golden amber highlights",
    swatches: { canvas: "#0C0E12", surface: "#141820", text: "#F8FAFC", accent: "#F59E0B" },
  },
  {
    id: "abyssal-twilight",
    name: "Abyssal Twilight",
    mode: "dark",
    description: "Deep nocturnal violet-black with soft amethyst accents",
    swatches: { canvas: "#090914", surface: "#121226", text: "#F3F4F6", accent: "#8B5CF6" },
  },
  {
    id: "oled-carbon",
    name: "True OLED Carbon",
    mode: "dark",
    description: "Pure black OLED canvas for zero light bleed at night",
    swatches: { canvas: "#000000", surface: "#0A0E17", text: "#F8FAFC", accent: "#60A5FA" },
  },
  {
    id: "warm-paper",
    name: "Warm Paper",
    mode: "light",
    description: "Gentle warm-ivory textbook paper with deep cobalt blue",
    swatches: { canvas: "#FAF8F5", surface: "#FFFFFF", text: "#1E293B", accent: "#2563EB" },
  },
  {
    id: "crisp-studio",
    name: "Crisp Studio",
    mode: "light",
    description: "Bright clean daylight studio with precision cerulean blue",
    swatches: { canvas: "#F8FAFC", surface: "#FFFFFF", text: "#0F172A", accent: "#0284C7" },
  },
];

export type FontSizeScale = "standard" | "comfortable" | "large";

export interface AppSettings {
  themeId: ThemeId;
  fontSize: FontSizeScale;
  defaultStudyMinutes: number;
  defaultBreakMinutes: number;
  timerSound: boolean;
  sstIncludeInTextDefault: boolean;
  autoSaveEnabled: boolean;
  reducedMotion: boolean;
}

const SETTINGS_STORAGE_KEY = "c10_app_settings_v1";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeId: "midnight-cobalt",
  fontSize: "standard",
  defaultStudyMinutes: 45,
  defaultBreakMinutes: 10,
  timerSound: true,
  sstIncludeInTextDefault: true,
  autoSaveEnabled: true,
  reducedMotion: false,
};

export function getThemeOption(themeId: ThemeId): ThemeOption {
  return COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0];
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      // Respect legacy light/dark toggle if present
      const legacy = window.localStorage.getItem("c10_theme");
      if (legacy === "light") {
        return { ...DEFAULT_APP_SETTINGS, themeId: "warm-paper" };
      }
      return DEFAULT_APP_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validTheme = COLOR_THEMES.some((t) => t.id === parsed.themeId)
      ? (parsed.themeId as ThemeId)
      : DEFAULT_APP_SETTINGS.themeId;
    const validFont: FontSizeScale =
      parsed.fontSize === "comfortable" || parsed.fontSize === "large"
        ? parsed.fontSize
        : "standard";
    return {
      themeId: validTheme,
      fontSize: validFont,
      defaultStudyMinutes: Math.max(
        10,
        Math.min(180, Number(parsed.defaultStudyMinutes) || DEFAULT_APP_SETTINGS.defaultStudyMinutes),
      ),
      defaultBreakMinutes: Math.max(
        3,
        Math.min(60, Number(parsed.defaultBreakMinutes) || DEFAULT_APP_SETTINGS.defaultBreakMinutes),
      ),
      timerSound: parsed.timerSound !== false,
      sstIncludeInTextDefault: parsed.sstIncludeInTextDefault !== false,
      autoSaveEnabled: parsed.autoSaveEnabled !== false,
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    const opt = getThemeOption(settings.themeId);
    window.localStorage.setItem("c10_theme", opt.mode);
  } catch {
    // Ignore quota/storage errors
  }
}

export function applySettingsToDocument(settings: AppSettings): void {
  const theme = getThemeOption(settings.themeId);
  const root = document.documentElement;
  root.setAttribute("data-theme", theme.id);
  root.classList.toggle("dark", theme.mode === "dark");
  root.setAttribute("data-reduced-motion", settings.reducedMotion ? "true" : "false");
  const px = settings.fontSize === "large" ? "18px" : settings.fontSize === "comfortable" ? "17px" : "16px";
  root.style.fontSize = px;
}
