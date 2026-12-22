export type ThemeId =
  // Dark Mode (20)
  | "navy"
  | "pine"
  | "walnut"
  | "wine"
  | "carbon"
  | "plum"
  | "petrol"
  | "rust"
  | "moss"
  | "denim"
  | "graphite"
  | "teal"
  | "grape"
  | "olive"
  | "slate"
  | "cocoa"
  | "spruce"
  | "berry"
  | "ash"
  | "midnight"
  // Light Mode (10)
  | "paper"
  | "chalk"
  | "sage"
  | "cream"
  | "lilac"
  | "blush"
  | "mint"
  | "butter"
  | "ice"
  | "sand";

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
  // =========================================================================
  // Dark Mode (20)
  // =========================================================================
  {
    id: "navy",
    name: "Navy",
    mode: "dark",
    description: "Deep navy canvas with bright cobalt blue accents",
    swatches: { canvas: "#070D1A", surface: "#101B33", text: "#F1F5F9", accent: "#3B82F6" },
  },
  {
    id: "pine",
    name: "Pine",
    mode: "dark",
    description: "Forest pine night surfaces with crisp emerald highlights",
    swatches: { canvas: "#08120C", surface: "#112218", text: "#ECFDF5", accent: "#22C55E" },
  },
  {
    id: "walnut",
    name: "Walnut",
    mode: "dark",
    description: "Warm dark walnut desk with golden amber accents",
    swatches: { canvas: "#140E09", surface: "#221810", text: "#F5EDE4", accent: "#D97706" },
  },
  {
    id: "wine",
    name: "Wine",
    mode: "dark",
    description: "Deep burgundy wine canvas with rose-crimson ink",
    swatches: { canvas: "#17090D", surface: "#261117", text: "#FDF2F4", accent: "#E11D48" },
  },
  {
    id: "carbon",
    name: "Carbon",
    mode: "dark",
    description: "Pure monochrome carbon workspace with neutral silver focus",
    swatches: { canvas: "#0A0A0A", surface: "#171717", text: "#FAFAFA", accent: "#A3A3A3" },
  },
  {
    id: "plum",
    name: "Plum",
    mode: "dark",
    description: "Rich dark plum tones paired with vibrant violet accents",
    swatches: { canvas: "#140A19", surface: "#22122B", text: "#F6F0FA", accent: "#A855F7" },
  },
  {
    id: "petrol",
    name: "Petrol",
    mode: "dark",
    description: "Deep petrol blue-green canvas with crisp teal highlights",
    swatches: { canvas: "#061317", surface: "#0E2329", text: "#ECFEFF", accent: "#14B8A6" },
  },
  {
    id: "rust",
    name: "Rust",
    mode: "dark",
    description: "Dark espresso-rust study palette with warm orange accents",
    swatches: { canvas: "#170B08", surface: "#26140F", text: "#FBEFEB", accent: "#F97316" },
  },
  {
    id: "moss",
    name: "Moss",
    mode: "dark",
    description: "Nocturnal moss green canvas with luminous lime accents",
    swatches: { canvas: "#0E1208", surface: "#1A2110", text: "#F4FCE3", accent: "#84CC16" },
  },
  {
    id: "denim",
    name: "Denim",
    mode: "dark",
    description: "Classic dark denim slate paired with warm gold highlights",
    swatches: { canvas: "#111827", surface: "#1F2937", text: "#F3F4F6", accent: "#FBBF24" },
  },
  {
    id: "graphite",
    name: "Graphite",
    mode: "dark",
    description: "Neutral dark graphite cards with crisp coral-rose accents",
    swatches: { canvas: "#121316", surface: "#1E2025", text: "#F4F4F5", accent: "#F43F5E" },
  },
  {
    id: "teal",
    name: "Teal",
    mode: "dark",
    description: "Abyssal teal workspace with bright aqua-mint highlights",
    swatches: { canvas: "#0A1718", surface: "#13292B", text: "#F0FDFA", accent: "#2DD4BF" },
  },
  {
    id: "grape",
    name: "Grape",
    mode: "dark",
    description: "Deep grape night palette with soft indigo highlights",
    swatches: { canvas: "#110D1B", surface: "#1E182E", text: "#F5F3FF", accent: "#818CF8" },
  },
  {
    id: "olive",
    name: "Olive",
    mode: "dark",
    description: "Muted dark olive study desk with sunlit yellow accents",
    swatches: { canvas: "#12130B", surface: "#1F2114", text: "#F7F7ED", accent: "#EAB308" },
  },
  {
    id: "slate",
    name: "Slate",
    mode: "dark",
    description: "Cool steel-slate canvas with crisp sky blue accents",
    swatches: { canvas: "#0F141A", surface: "#1A222C", text: "#E5E9F0", accent: "#38BDF8" },
  },
  {
    id: "cocoa",
    name: "Cocoa",
    mode: "dark",
    description: "Rich dark cocoa surfaces with warm tangerine highlights",
    swatches: { canvas: "#181210", surface: "#281E1B", text: "#FAF3F0", accent: "#FB923C" },
  },
  {
    id: "spruce",
    name: "Spruce",
    mode: "dark",
    description: "Deep spruce evergreen tones with golden amber accents",
    swatches: { canvas: "#091412", surface: "#122622", text: "#E6F4F1", accent: "#F59E0B" },
  },
  {
    id: "berry",
    name: "Berry",
    mode: "dark",
    description: "Dark berry night canvas with vivid pink accents",
    swatches: { canvas: "#180B14", surface: "#291322", text: "#FDF2F8", accent: "#EC4899" },
  },
  {
    id: "ash",
    name: "Ash",
    mode: "dark",
    description: "Smoked ash charcoal desk with crisp crimson focus",
    swatches: { canvas: "#141416", surface: "#222226", text: "#F4F4F5", accent: "#EF4444" },
  },
  {
    id: "midnight",
    name: "Midnight",
    mode: "dark",
    description: "Ultra-deep midnight blue-black with bright cyan highlights",
    swatches: { canvas: "#05070F", surface: "#0D1221", text: "#E2E8F0", accent: "#22D3EE" },
  },

  // =========================================================================
  // Light Mode (10)
  // =========================================================================
  {
    id: "paper",
    name: "Paper",
    mode: "light",
    description: "Warm textbook paper canvas with crisp royal blue accents",
    swatches: { canvas: "#FAF8F4", surface: "#FFFFFF", text: "#1E293B", accent: "#2563EB" },
  },
  {
    id: "chalk",
    name: "Chalk",
    mode: "light",
    description: "Clean minimalist chalk white with bold obsidian ink",
    swatches: { canvas: "#F4F4F5", surface: "#FFFFFF", text: "#09090B", accent: "#18181B" },
  },
  {
    id: "sage",
    name: "Sage",
    mode: "light",
    description: "Calm sage-tinted daylight theme with crisp forest green",
    swatches: { canvas: "#F2F6F0", surface: "#FFFFFF", text: "#1A2E22", accent: "#16A34A" },
  },
  {
    id: "cream",
    name: "Cream",
    mode: "light",
    description: "Soft parchment cream with warm deep-amber accents",
    swatches: { canvas: "#F7F1E6", surface: "#FFFCF7", text: "#2E2318", accent: "#B45309" },
  },
  {
    id: "lilac",
    name: "Lilac",
    mode: "light",
    description: "Airy lilac paper canvas with crisp violet accents",
    swatches: { canvas: "#F5F2FA", surface: "#FFFFFF", text: "#231936", accent: "#7C3AED" },
  },
  {
    id: "blush",
    name: "Blush",
    mode: "light",
    description: "Soft blush study sheet with bold rose-crimson highlights",
    swatches: { canvas: "#FDF2F4", surface: "#FFFFFF", text: "#33181D", accent: "#E11D48" },
  },
  {
    id: "mint",
    name: "Mint",
    mode: "light",
    description: "Fresh mint daylight workspace with precision teal accents",
    swatches: { canvas: "#EFF7F6", surface: "#FFFFFF", text: "#132A2E", accent: "#0D9488" },
  },
  {
    id: "butter",
    name: "Butter",
    mode: "light",
    description: "Sunlit buttercream sheet with warm ochre highlights",
    swatches: { canvas: "#FCF9EB", surface: "#FFFDF5", text: "#2E2914", accent: "#CA8A04" },
  },
  {
    id: "ice",
    name: "Ice",
    mode: "light",
    description: "Crisp glacier ice canvas with bright cerulean blue",
    swatches: { canvas: "#F0F5FA", surface: "#FFFFFF", text: "#0F172A", accent: "#0284C7" },
  },
  {
    id: "sand",
    name: "Sand",
    mode: "light",
    description: "Warm desert sand paper paired with terracotta orange",
    swatches: { canvas: "#F5EFEA", surface: "#FFFFFF", text: "#2D1F18", accent: "#EA580C" },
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
  avatarDataUrl?: string;
}

const SETTINGS_STORAGE_KEY = "c10_app_settings_v1";

const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  "midnight-cobalt": "navy",
  "obsidian-sapphire": "midnight",
  "nordic-slate": "slate",
  "graphite-mint": "pine",
  "deep-teal-desk": "petrol",
  "ink-amber": "walnut",
  "abyssal-twilight": "grape",
  "oled-carbon": "carbon",
  "warm-paper": "paper",
  "crisp-studio": "ice",
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeId: "navy",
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
      const legacy = window.localStorage.getItem("c10_theme");
      if (legacy === "light") {
        return { ...DEFAULT_APP_SETTINGS, themeId: "paper" };
      }
      return DEFAULT_APP_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawThemeId = String(parsed.themeId ?? "");
    const mappedId = LEGACY_THEME_MAP[rawThemeId] ?? rawThemeId;
    const validTheme = COLOR_THEMES.some((t) => t.id === mappedId)
      ? (mappedId as ThemeId)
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
      avatarDataUrl:
        typeof parsed.avatarDataUrl === "string" && parsed.avatarDataUrl.startsWith("data:image/")
          ? parsed.avatarDataUrl
          : undefined,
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

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const num = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixHex(a: string, b: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  const r = Math.round(r1 * (1 - w) + r2 * w);
  const g = Math.round(g1 * (1 - w) + g2 * w);
  const bl = Math.round(b1 * (1 - w) + b2 * w);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

export function applySettingsToDocument(settings: AppSettings): void {
  const theme = getThemeOption(settings.themeId);
  const root = document.documentElement;
  const { canvas, surface, text, accent } = theme.swatches;
  const isDark = theme.mode === "dark";

  root.setAttribute("data-theme", theme.id);
  root.classList.toggle("dark", isDark);
  root.setAttribute("data-reduced-motion", settings.reducedMotion ? "true" : "false");

  // Dynamically apply the 4 exact theme colors and derived high-contrast surfaces
  const inset = isDark ? mixHex(canvas, surface, 0.45) : mixHex(canvas, "#000000", 0.035);
  const hover = isDark ? mixHex(surface, text, 0.08) : mixHex(canvas, "#000000", 0.075);
  const borderHairline = isDark ? mixHex(surface, text, 0.16) : mixHex(canvas, text, 0.18);
  const borderSubtle = isDark ? mixHex(surface, text, 0.10) : mixHex(canvas, text, 0.10);
  const textSecondary = isDark ? mixHex(text, canvas, 0.20) : mixHex(text, canvas, 0.18);
  const textMuted = isDark ? mixHex(text, canvas, 0.42) : mixHex(text, canvas, 0.44);
  const accentHover = isDark ? mixHex(accent, "#000000", 0.16) : mixHex(accent, "#000000", 0.14);
  const accentSoft = isDark ? mixHex(accent, "#FFFFFF", 0.24) : mixHex(accent, "#FFFFFF", 0.16);
  const accentDark = mixHex(accent, "#000000", 0.28);

  root.style.setProperty("--bg-canvas", canvas);
  root.style.setProperty("--bg-surface", surface);
  root.style.setProperty("--bg-inset", inset);
  root.style.setProperty("--bg-hover", hover);
  root.style.setProperty("--border-hairline", borderHairline);
  root.style.setProperty("--border-subtle", borderSubtle);
  root.style.setProperty("--text-primary", text);
  root.style.setProperty("--text-secondary", textSecondary);
  root.style.setProperty("--text-muted", textMuted);
  root.style.setProperty("--accent-primary", accent);
  root.style.setProperty("--accent-hover", accentHover);
  root.style.setProperty("--accent-soft", accentSoft);
  root.style.setProperty("--color-indigo-700", accentDark);
  root.style.setProperty("--color-indigo-600", accent);
  root.style.setProperty("--color-indigo-500", isDark ? accentHover : accentSoft);
  root.style.setProperty("--color-indigo-400", isDark ? accentSoft : accent);
  root.style.setProperty("--color-indigo-300", mixHex(accent, "#FFFFFF", isDark ? 0.42 : 0.32));
  root.style.setProperty("color-scheme", isDark ? "dark" : "light");

  const px = settings.fontSize === "large" ? "18px" : settings.fontSize === "comfortable" ? "17px" : "16px";
  root.style.fontSize = px;
}
