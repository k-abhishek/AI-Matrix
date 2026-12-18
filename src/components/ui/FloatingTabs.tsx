import React, { useId } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { cn } from "../../utils/cn";

export interface FloatingTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Optional route path to navigate to when selected */
  path?: string;
  /** Match route path exactly instead of prefix matching */
  matchExact?: boolean;
  /** Optional trailing badge or count */
  badge?: React.ReactNode;
  disabled?: boolean;
}

export interface FloatingTabsProps<T extends string = string> {
  items: FloatingTabItem<T>[];
  /** Controlled active tab id; when omitted, inferred from item.path and current location */
  activeId?: T;
  /** Fallback tab id when inferring from route and no path matches */
  defaultId?: T;
  /** Callback fired when a tab is clicked */
  onChange?: (id: T, item: FloatingTabItem<T>) => void;
  /** Accessible label for the navigation landmark */
  ariaLabel?: string;
  /** Layout orientation of the tab list */
  orientation?: "vertical" | "horizontal";
  /** Unique layoutId for the spring-animated active indicator */
  layoutId?: string;
  className?: string;
}

/**
 * Floating tab navigation rail with spring-based active indicator motion.
 * Supports both route-driven navigation (via `item.path`) and controlled state (via `activeId` / `onChange`).
 */
export function FloatingTabs<T extends string = string>({
  items,
  activeId,
  defaultId,
  onChange,
  ariaLabel = "Section navigation",
  orientation = "vertical",
  layoutId,
  className,
}: FloatingTabsProps<T>) {
  const location = useLocation();
  const navigate = useNavigate();
  const generatedId = useId();
  const indicatorLayoutId = layoutId ?? `floating-tabs-active-${generatedId}`;

  const resolvedActiveId: T | undefined =
    activeId ??
    items.find((item) => {
      if (!item.path) return false;
      if (item.matchExact) return location.pathname === item.path;
      return (
        location.pathname === item.path ||
        location.pathname.startsWith(`${item.path}/`)
      );
    })?.id ??
    defaultId ??
    items[0]?.id;

  const isVertical = orientation === "vertical";

  const handleSelect = (item: FloatingTabItem<T>) => {
    if (item.disabled) return;
    onChange?.(item.id, item);
    if (item.path) {
      navigate(item.path);
    }
  };

  return (
    <motion.nav
      aria-label={ariaLabel}
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={cn(
        "rounded-2xl border border-border/70 bg-card/80 p-1.5 shadow-sm backdrop-blur-md",
        isVertical
          ? "w-full md:w-52 shrink-0 md:sticky md:top-8"
          : "inline-flex w-auto shrink-0",
        className,
      )}
    >
      <div
        role="tablist"
        aria-orientation={orientation}
        className={cn("flex gap-1", isVertical ? "flex-col" : "flex-row")}
      >
        {items.map((item) => {
          const isActive = resolvedActiveId === item.id;
          const Icon = item.icon;

          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={item.disabled}
              whileTap={item.disabled ? undefined : { scale: 0.98 }}
              onClick={() => handleSelect(item)}
              className={cn(
                "relative flex items-center justify-start gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring select-none cursor-pointer disabled:opacity-50 disabled:pointer-events-none",
                isVertical && "w-full",
                isActive
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {isActive && (
                <motion.div
                  layoutId={indicatorLayoutId}
                  className="absolute inset-0 rounded-xl bg-accent/80 border border-border/80 shadow-xs"
                  transition={{
                    type: "spring",
                    stiffness: 420,
                    damping: 32,
                  }}
                />
              )}
              <span className="relative z-10 flex w-full items-center gap-2.5">
                {Icon && (
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  />
                )}
                <span className="truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span className="ml-auto shrink-0">{item.badge}</span>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
}

export default FloatingTabs;
