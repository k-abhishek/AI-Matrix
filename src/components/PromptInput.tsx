import React, { useState, useRef, useMemo, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Globe, Bot, MessageSquare, Search, Send } from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import { cn } from "../utils/cn";
import { agentApi } from "../api";
import PromptBar, { type PromptBarModel } from "./PromptBar";
import type { AgentDTO } from "../types";

export type PromptMode = "chat" | "search";

export interface PromptInputProps {
  className?: string;
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  busy?: boolean;
  mode?: PromptMode;
  defaultMode?: PromptMode;
  selectedAgentId?: string | null;
  agentLocked?: boolean;
  onAgentChange?: (agentId: string | null) => void;
  onModeChange?: (mode: PromptMode) => void;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onStop?: () => void;
  menuPlacement?: "top" | "bottom";
}

export const PromptInput: React.FC<PromptInputProps> = ({
  className,
  value,
  defaultValue = "",
  placeholder,
  disabled = false,
  busy = false,
  mode: controlledMode,
  defaultMode = "chat",
  selectedAgentId: controlledAgentId,
  agentLocked = false,
  onAgentChange,
  onModeChange,
  onChange,
  onSubmit,
  onStop,
  menuPlacement,
}) => {
  const { t } = useLingui();
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [internalMode, setInternalMode] = useState<PromptMode>(defaultMode);
  const [internalAgentId, setInternalAgentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingAttachResolveRef = useRef<((files: string[]) => void) | null>(
    null,
  );
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const resolvedMenuPlacement =
    menuPlacement ?? (pathname === "/" ? "bottom" : "top");

  const isAgentControlled = controlledAgentId !== undefined;
  const currentAgentId = isAgentControlled
    ? controlledAgentId
    : internalAgentId;

  const { data: agents = [] } = useQuery<AgentDTO[]>({
    queryKey: ["agents", "ACTIVE"],
    queryFn: () => agentApi.list({ status: "ACTIVE" }),
    staleTime: 60_000,
    retry: false,
  });

  const publishedAgents = agents.filter((a) => Boolean(a.activeVersionId));
  const selectableAgents =
    publishedAgents.length > 0 ? publishedAgents : agents;

  const agentModels = useMemo<PromptBarModel[]>(() => {
    const defaultItem: PromptBarModel = {
      key: "__default__",
      name: t({ id: "prompt.agent.defaultName", message: "Default Agent" }),
      tag: t({ id: "prompt.agent.defaultTag", message: "Default" }),
      icon: <Globe className="h-3.5 w-3.5 text-muted-foreground shrink-0" />,
    };
    const agentItems: PromptBarModel[] = selectableAgents.map((agent) => ({
      key: agent.id,
      name: agent.name,
      tag:
        agent.visibility === "WORKSPACE"
          ? t({ id: "prompt.agent.teamTag", message: "Team" })
          : t({ id: "prompt.agent.personalTag", message: "Personal" }),
      icon: <Bot className="h-3.5 w-3.5 text-primary shrink-0" />,
    }));
    return [defaultItem, ...agentItems];
  }, [selectableAgents, t]);

  const handleSelectAgent = useCallback(
    (nextAgentId: string | null) => {
      if (agentLocked) return;
      if (!isAgentControlled) {
        setInternalAgentId(nextAgentId);
      }
      onAgentChange?.(nextAgentId);
    },
    [agentLocked, isAgentControlled, onAgentChange],
  );

  const isControlled = value !== undefined;
  const currentPrompt = isControlled ? value : internalValue;

  const isModeControlled = controlledMode !== undefined;
  const currentMode = isModeControlled ? controlledMode : internalMode;

  const handleModeToggle = (newMode: PromptMode) => {
    if (!isModeControlled) {
      setInternalMode(newMode);
    }
    onModeChange?.(newMode);
  };

  const handlePromptChange = (nextValue: string) => {
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onChange?.(nextValue);
  };

  const handleSend = (text: string) => {
    const trimmedPrompt = text.trim();
    if (!trimmedPrompt || disabled) return;

    if (currentMode === "search") {
      navigate(`/search?q=${encodeURIComponent(trimmedPrompt)}`);
    } else {
      onSubmit?.(text);
    }
  };

  const handleAttach = useCallback(() => {
    return new Promise<string[]>((resolve) => {
      if (pendingAttachResolveRef.current) {
        pendingAttachResolveRef.current([]);
      }
      pendingAttachResolveRef.current = resolve;
      const input = fileInputRef.current;
      if (!input) {
        pendingAttachResolveRef.current = null;
        resolve([]);
        return;
      }
      input.value = "";
      input.click();
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
      ? Array.from(e.target.files).map((f) => f.name)
      : [];
    pendingAttachResolveRef.current?.(files);
    pendingAttachResolveRef.current = null;
  };

  const computedPlaceholder =
    placeholder !== undefined
      ? placeholder
      : currentMode === "search"
        ? t({
            id: "prompt.placeholder.search",
            message: "Search anything...",
          })
        : t({
            id: "prompt.placeholder.chat",
            message: "Ask me anything...",
          });

  const modeToggle = (
    <div className="inline-flex items-center rounded-full bg-muted/60 p-0.5 border border-border/40 text-xs select-none">
      <button
        type="button"
        onClick={() => handleModeToggle("chat")}
        disabled={disabled}
        className={cn(
          "relative flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors outline-none",
          currentMode === "chat"
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {currentMode === "chat" && (
          <motion.div
            layoutId="prompt-mode-indicator"
            className="absolute inset-0 rounded-full bg-background shadow-sm border border-border/40"
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
          />
        )}
        <MessageSquare className="relative z-10 h-3.5 w-3.5" />
        <span className="relative z-10 text-xs">
          <Trans id="prompt.mode.chat">Chat</Trans>
        </span>
      </button>

      <button
        type="button"
        onClick={() => handleModeToggle("search")}
        disabled={disabled}
        className={cn(
          "relative flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors outline-none",
          currentMode === "search"
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {currentMode === "search" && (
          <motion.div
            layoutId="prompt-mode-indicator"
            className="absolute inset-0 rounded-full bg-background shadow-sm border border-border/40"
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
          />
        )}
        <Search className="relative z-10 h-3.5 w-3.5" />
        <span className="relative z-10 text-xs">
          <Trans id="prompt.mode.search">Search</Trans>
        </span>
      </button>
    </div>
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        disabled={disabled}
        onChange={handleFileChange}
        aria-hidden="true"
        tabIndex={-1}
      />
      <PromptBar
        fieldClassName={className}
        value={currentPrompt}
        onChange={handlePromptChange}
        disabled={disabled}
        busy={busy}
        placeholder={computedPlaceholder}
        models={currentMode === "chat" ? agentModels : []}
        selectedModel={currentAgentId ?? "__default__"}
        onModelChange={(key) =>
          handleSelectAgent(key === "__default__" ? null : key)
        }
        modelLocked={agentLocked}
        modelLockedTitle={
          agentLocked
            ? t({
                id: "prompt.agent.lockedTitle",
                message: "Agent is pinned for this conversation",
              })
            : t({
                id: "prompt.agent.selectTitle",
                message: "Select an agent (defaults to platform assistant)",
              })
        }
        efforts={[]}
        toolbarLeft={modeToggle}
        submitIcon={
          currentMode === "search" && !busy ? (
            <Search className="h-4 w-4" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )
        }
        submitLabel={
          busy
            ? t({ id: "prompt.action.stop", message: "Stop" })
            : currentMode === "search"
              ? t({ id: "prompt.action.search", message: "Search" })
              : t({ id: "prompt.action.send", message: "Send message" })
        }
        onAttach={handleAttach}
        onSend={handleSend}
        onStop={onStop}
        menuPlacement={resolvedMenuPlacement}
      />
    </>
  );
};

export default PromptInput;
