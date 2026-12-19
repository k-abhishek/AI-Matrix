import React, { useEffect } from "react";
import { Bell, CheckCircle2, Loader2, RefreshCw, X } from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import { Button } from "../ui/button";
import { toast } from "../ui/sonner";
import {
  usePendingApprovals,
  useResolveApproval,
} from "../../hooks/useApprovals";
import { useChatStore } from "../../store";
import type { StreamChatCallbacks } from "../../api";
import type { ApprovalAction } from "../../types";
import ApprovalCard from "./ApprovalCard";

export interface ApprovalInboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ApprovalInbox: React.FC<ApprovalInboxProps> = ({
  open,
  onOpenChange,
}) => {
  const { t } = useLingui();
  const {
    data: approvals = [],
    isLoading,
    error,
    refetch,
  } = usePendingApprovals({ enabled: open });

  const resolveMutation = useResolveApproval();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  const pendingApprovals = approvals.filter((a) => a.status === "PENDING");

  const handleResolve = async (
    approvalId: string,
    action: ApprovalAction,
    editedParameters?: Record<string, unknown>,
  ) => {
    const targetItem = pendingApprovals.find((a) => a.id === approvalId);
    const chatState = useChatStore.getState();
    const isActiveChat =
      Boolean(targetItem?.conversationId) &&
      chatState.currentChatId === targetItem?.conversationId;
    const approved = action !== "REJECT";

    const callbacks: StreamChatCallbacks = isActiveChat
      ? {
          onStatus: (data) => {
            chatState.addStatusStep(
              data.taskName ||
                (data.tool ? `Using ${data.tool}...` : "Thinking..."),
              "in_progress",
            );
          },
          onToken: (chunk) => {
            chatState.completeStatusSteps("completed");
            chatState.appendStreamChunk(chunk);
          },
          onToolEnd: (data) => {
            chatState.completeStatusSteps("completed");
            if (data.citations && data.citations.length > 0) {
              chatState.updateLastMessage({ citations: data.citations });
            }
          },
          onApprovalRequired: (data) => {
            chatState.completeStatusSteps("completed");
            chatState.addStatusStep(
              `Waiting for approval: ${data.toolName}`,
              "in_progress",
            );
            chatState.updateLastMessage({
              approval: { ...data, status: "PENDING" },
            });
          },
          onDone: (data) => {
            chatState.completeStatusSteps("completed");
            chatState.updateLastMessage({
              ...(data.message ? { content: data.message } : {}),
              ...(data.toolCalls && data.toolCalls.length > 0
                ? { toolCalls: data.toolCalls }
                : {}),
              ...(data.citations && data.citations.length > 0
                ? { citations: data.citations }
                : {}),
            });
          },
        }
      : {};

    if (isActiveChat) {
      chatState.updateApprovalById(approvalId, {
        status: approved ? "APPROVED" : "REJECTED",
        ...(editedParameters ? { parameters: editedParameters } : {}),
      });
    }

    try {
      await resolveMutation.mutateAsync({
        approvalId,
        body: { action, editedParameters },
        callbacks,
      });
      toast.success(
        action === "REJECT"
          ? t({ id: "approvals.toast.rejected", message: "Approval rejected" })
          : t({ id: "approvals.toast.granted", message: "Approval granted" }),
      );
    } catch (err) {
      if (isActiveChat) {
        chatState.updateApprovalById(approvalId, { status: "PENDING" });
      }
      toast.error(
        t({
          id: "approvals.toast.resolveError",
          message: "Failed to resolve approval",
        }),
        {
          description:
            err instanceof Error
              ? err.message
              : t({ id: "common.tryAgain", message: "Please try again." }),
        },
      );
    }
  };

  const pendingCount = pendingApprovals.length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-background/60 backdrop-blur-xs"
      onClick={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
      aria-label={t({
        id: "approvals.inbox.ariaLabel",
        message: "Pending Approvals Inbox",
      })}
    >
      <div
        className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                <Trans id="approvals.inbox.title">Pending Approvals</Trans>
              </h2>
              <p className="text-[11px] text-muted-foreground">
                {t({
                  id: "approvals.inbox.awaitingCount",
                  message: `${pendingCount} awaiting your decision`,
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => refetch()}
              aria-label={t({
                id: "approvals.inbox.refreshAriaLabel",
                message: "Refresh approvals",
              })}
              className="h-8 w-8"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label={t({
                id: "approvals.inbox.closeAriaLabel",
                message: "Close approvals inbox",
              })}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span className="text-xs">
                <Trans id="approvals.inbox.loading">
                  Loading pending approvals…
                </Trans>
              </span>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center space-y-2">
              <p className="text-xs text-destructive font-medium">
                <Trans id="approvals.inbox.loadError">
                  Failed to load approvals
                </Trans>
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="text-xs"
              >
                <Trans id="common.retry">Retry</Trans>
              </Button>
            </div>
          ) : pendingApprovals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-500/70" />
              <p className="text-sm font-medium text-foreground">
                <Trans id="approvals.inbox.emptyTitle">All caught up</Trans>
              </p>
              <p className="text-xs text-muted-foreground max-w-xs">
                <Trans id="approvals.inbox.emptyDescription">
                  There are no pending tool approvals in your workspace right now.
                </Trans>
              </p>
            </div>
          ) : (
            pendingApprovals.map((item) => (
              <ApprovalCard
                key={item.id}
                approvalId={item.id}
                toolName={item.toolName}
                connectorName={item.connectorName}
                targetSummary={item.targetSummary}
                parameters={item.parameters}
                expiresAt={item.expiresAt}
                status={item.status}
                isResolving={resolveMutation.isPending}
                onResolve={handleResolve}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ApprovalInbox;
