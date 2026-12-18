import React from "react";
import { useLocation } from "react-router-dom";
import { Brain, Settings, SlidersHorizontal } from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import PageHeader from "../components/ui/PageHeader";
import {
  FloatingTabs,
  type FloatingTabItem,
} from "../components/ui/FloatingTabs";
import { MemorySettingsSection } from "../components/settings/memory/MemorySettingsSection";
import { PreferencesSettingsSection } from "../components/settings/preferences/PreferencesSettingsSection";

export const UserSettingsPage: React.FC = () => {
  const { t } = useLingui();
  const location = useLocation();
  const isPreferences = location.pathname.startsWith("/settings/preferences");

  const settingsTabs: FloatingTabItem<"preferences" | "memory">[] = [
    {
      id: "preferences",
      label: t({ id: "settings.tabs.preferences", message: "Preferences" }),
      path: "/settings/preferences",
      icon: SlidersHorizontal,
    },
    {
      id: "memory",
      label: t({ id: "settings.tabs.memory", message: "Memory" }),
      path: "/settings/memory",
      icon: Brain,
    },
  ];

  return (
    <div className="flex-1 flex flex-col md:flex-row items-start p-6 md:p-8 max-w-7xl mx-auto w-full gap-6 md:gap-8">
      <FloatingTabs
        items={settingsTabs}
        defaultId="memory"
        ariaLabel={t({
          id: "settings.navigationAriaLabel",
          message: "Settings navigation",
        })}
        layoutId="settings-floating-tab-active"
      />
      <div className="flex-1 min-w-0 w-full flex flex-col space-y-8">
        <PageHeader
          icon={Settings}
          eyebrow={t({ id: "settings.eyebrow", message: "User Settings" })}
          title={
            isPreferences
              ? t({ id: "settings.preferences.title", message: "Preferences" })
              : t({ id: "settings.memory.title", message: "My AI Memory" })
          }
          description={
            isPreferences
              ? t({
                  id: "settings.preferences.description",
                  message:
                    "Customize your workspace appearance, notification behavior, and personal assistant defaults.",
                })
              : t({
                  id: "settings.memory.description",
                  message:
                    "Import memories from other AI assistants, review and approve extracted facts before saving, and manage your personal AI persona and privacy controls.",
                })
          }
        />

        {isPreferences ? (
          <section
            aria-label={t({
              id: "settings.preferences.sectionAriaLabel",
              message: "User Preferences settings",
            })}
            className="flex-1"
          >
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              <span>
                <Trans id="settings.preferences.sectionTitle">
                  General Preferences
                </Trans>
              </span>
            </div>
            <PreferencesSettingsSection />
          </section>
        ) : (
          <section
            aria-label={t({
              id: "settings.memory.sectionAriaLabel",
              message: "My AI Memory settings",
            })}
            className="flex-1"
          >
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
              <Brain className="h-4 w-4 text-primary" />
              <span>
                <Trans id="settings.memory.sectionTitle">
                  Memory & Persona Controls
                </Trans>
              </span>
            </div>
            <MemorySettingsSection />
          </section>
        )}
      </div>
    </div>
  );
};

export default UserSettingsPage;
