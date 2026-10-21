import {
  DEFAULT_SITE_SETTINGS,
  HexColorSchema,
  type SiteSettings,
} from "@geekbase-labs/shared-types";

export type SiteTheme = {
  siteName: string;
  logoUrl: string | null;
  announcement: string;
  // The admin's "accept orders" switch. The backend refuses either way; this
  // only spares the shopper a button that can't work.
  ordersEnabled: boolean;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  siteName: DEFAULT_SITE_SETTINGS.siteName,
  logoUrl: DEFAULT_SITE_SETTINGS.logoUrl,
  announcement: DEFAULT_SITE_SETTINGS.announcement,
  ordersEnabled: DEFAULT_SITE_SETTINGS.ordersEnabled,
  colors: {
    primary: DEFAULT_SITE_SETTINGS.primaryColor,
    secondary: DEFAULT_SITE_SETTINGS.secondaryColor,
    accent: DEFAULT_SITE_SETTINGS.accentColor,
  },
};

// Colours reach the app as raw strings and go straight into style props, so
// anything that isn't a hex colour falls back rather than being handed to the
// native layer.
function safeColor(value: string, fallback: string): string {
  return HexColorSchema.safeParse(value).success ? value : fallback;
}

export function themeFromSettings(settings: SiteSettings | undefined): SiteTheme {
  if (!settings) return DEFAULT_SITE_THEME;

  return {
    siteName: settings.siteName.trim() || DEFAULT_SITE_THEME.siteName,
    logoUrl: settings.logoUrl,
    // Admin-editable; an empty string drops the strip, as on the website.
    announcement: settings.announcement.trim(),
    // A Worker one deploy behind doesn't send the switch yet.
    ordersEnabled: settings.ordersEnabled ?? DEFAULT_SITE_THEME.ordersEnabled,
    colors: {
      primary: safeColor(settings.primaryColor, DEFAULT_SITE_THEME.colors.primary),
      secondary: safeColor(
        settings.secondaryColor,
        DEFAULT_SITE_THEME.colors.secondary,
      ),
      accent: safeColor(settings.accentColor, DEFAULT_SITE_THEME.colors.accent),
    },
  };
}
