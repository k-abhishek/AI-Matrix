import React, { useContext } from "react";
import { Globe, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Trans, useLingui } from "@lingui/react/macro";
import ThemeContext from "../../../context/ThemeContext";
import { useUserStore } from "../../../store/userStore";
import { cn } from "../../../utils/cn";
import { ENABLED_LOCALES } from "../../../i18n/locales";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

export interface LocaleOption {
  value: string;
  label: string;
  region: string;
}

export const LOCALE_OPTIONS: LocaleOption[] = ENABLED_LOCALES.map((locale) => ({
  value: locale.code,
  label: locale.label,
  region: locale.region,
}));

/**
 * Divided preferences panel for workspace appearance and regional locale settings.
 */
export const PreferencesSettingsSection: React.FC = () => {
  const { t } = useLingui();
  const themeContext = useContext(ThemeContext);
  const storeTheme = useUserStore((state) => state.settings.theme);
  const setStoreTheme = useUserStore((state) => state.setTheme);
  const locale = useUserStore((state) => state.settings.locale);
  const setLocale = useUserStore((state) => state.setLocale);

  const activeTheme = themeContext?.theme ?? storeTheme;

  const handleThemeChange = (nextTheme: "light" | "dark") => {
    if (themeContext) {
      themeContext.setTheme(nextTheme);
    } else {
      setStoreTheme(nextTheme);
    }
  };

  const handleLocaleChange = (nextLocale: string) => {
    setLocale(nextLocale);
    const selected = LOCALE_OPTIONS.find((item) => item.value === nextLocale);
    const localeLabel = selected?.label ?? nextLocale;
    toast.success(
      t({
        id: "settings.preferences.localeUpdated",
        message: `Locale updated to ${localeLabel}`,
      }),
    );
  };

  return (
    <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
      {/* Section 1: Language & Locale */}
      <div className="p-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1 md:max-w-md">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Globe className="h-4 w-4 text-primary shrink-0" />
            <label htmlFor="preferences-locale-select">
              <Trans id="settings.preferences.languageLabel">
                Language & Locale
              </Trans>
            </label>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <Trans id="settings.preferences.languageDescription">
              Choose your preferred language and regional formatting for dates,
              numbers, and assistant responses.
            </Trans>
          </p>
        </div>

        <div className="w-full md:w-72 shrink-0 space-y-2 align-middle">
          <Select value={locale} onValueChange={handleLocaleChange}>
            <SelectTrigger
              id="preferences-locale-select"
              aria-label={t({
                id: "settings.preferences.localeAriaLabel",
                message: "Locale",
              })}
              className="w-full h-9 rounded-lg bg-background"
            >
              <SelectValue
                placeholder={t({
                  id: "settings.preferences.selectLocalePlaceholder",
                  message: "Select locale",
                })}
              />
            </SelectTrigger>
            <SelectContent>
              {LOCALE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <span className="flex items-center gap-2">
                    <span>{option.label}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Section 2: Appearance */}
      <div className="p-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1 md:max-w-md">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {activeTheme === "dark" ? (
              <Moon className="h-4 w-4 text-primary shrink-0" />
            ) : (
              <Sun className="h-4 w-4 text-primary shrink-0" />
            )}
            <span>
              <Trans id="settings.preferences.appearanceLabel">
                Appearance
              </Trans>
            </span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <Trans id="settings.preferences.appearanceDescription">
              Select your preferred color theme for the workspace interface.
            </Trans>
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label={t({
            id: "settings.preferences.themeAriaLabel",
            message: "Workspace theme",
          })}
          className="inline-flex w-full md:w-auto rounded-xl border border-border bg-muted/40 p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={activeTheme === "light"}
            onClick={() => handleThemeChange("light")}
            className={cn(
              "flex-1 md:flex-none inline-flex items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activeTheme === "light"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Sun className="h-3.5 w-3.5" />
            <Trans id="settings.preferences.themeLight">Light</Trans>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={activeTheme === "dark"}
            onClick={() => handleThemeChange("dark")}
            className={cn(
              "flex-1 md:flex-none inline-flex items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
              activeTheme === "dark"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            <Trans id="settings.preferences.themeDark">Dark</Trans>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PreferencesSettingsSection;
