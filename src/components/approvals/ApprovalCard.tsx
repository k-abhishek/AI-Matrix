import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Pencil,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Trans, useLingui } from "@lingui/react/macro";
import type { AgentApprovalStatus, ApprovalAction } from "../../types";
import { cn } from "../../utils/cn";
import { Textarea } from "../ui/textarea";

export interface ApprovalCardProps {
  approvalId: string;
  toolName: string;
  connectorName?: string;
  targetSummary?: string;
  message?: string;
  parameters?: Record<string, unknown> | null;
  expiresAt?: string;
  status?: AgentApprovalStatus;
  isResolving?: boolean;
  onResolve?: (
    approvalId: string,
    action: ApprovalAction,
    editedParameters?: Record<string, unknown>,
  ) => void;
  className?: string;
}

function formatCountdown(
  expiresAt?: string,
  nowMs: number = Date.now(),
): string | null {
  if (!expiresAt) return null;
  const targetMs = new Date(expiresAt).getTime();
  if (Number.isNaN(targetMs)) return null;
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (diffSec <= 0) return "Expired";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function deriveTargetSummary(
  targetSummary?: string,
  parameters?: Record<string, unknown> | null,
): string | null {
  if (targetSummary && targetSummary.trim()) return targetSummary;
  if (!parameters) return null;
  const candidateKeys = [
    "channel",
    "channel_id",
    "channelName",
    "to",
    "recipient",
    "user",
    "user_id",
    "thread_ts",
    "url",
    "repository",
    "repo",
    "issue",
  ];
  for (const key of candidateKeys) {
    const val = parameters[key];
    if (typeof val === "string" && val.trim()) {
      return `${key}: ${val}`;
    }
  }
  return null;
}

export const ApprovalCard: React.FC<ApprovalCardProps> = ({
  approvalId,
  toolName,
  connectorName,
  targetSummary,
  message,
  parameters,
  expiresAt,
  status = "PENDING",
  isResolving = false,
  onResolve,
  className,
}) => {
  const { t } = useLingui();
  const [isEditing, setIsEditing] = useState(false);
  const [jsonDraft, setJsonDraft] = useState(() =>
    JSON.stringify(parameters ?? {}, null, 2),
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isPending = !status || status === "PENDING";

  useEffect(() => {
    setJsonDraft(JSON.stringify(parameters ?? {}, null, 2));
    setJsonError(null);
    setIsEditing(false);
  }, [approvalId, parameters]);

  useEffect(() => {
    if (!isPending || !expiresAt) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPending, expiresAt]);

  const countdown = useMemo(
    () => formatCountdown(expiresAt, nowMs),
    [expiresAt, nowMs],
  );
  const resolvedTarget = useMemo(
    () => deriveTargetSummary(targetSummary, parameters),
    [targetSummary, parameters],
  );

  const handleEditAndApprove = () => {
    if (!isEditing) {
      setJsonDraft(JSON.stringify(parameters ?? {}, null, 2));
      setJsonError(null);
      setIsEditing(true);
      return;
    }

    try {
      const parsed = JSON.parse(jsonDraft);
      if (
        parsed === null ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
        setJsonError(
          t({
            id: "approvals.card.invalidObjectError",
            message: "Parameters must be a valid JSON object.",
          }),
        );
        return;
      }
      setJsonError(null);
      onResolve?.(
        approvalId,
        "EDIT_APPROVE",
        parsed as Record<string, unknown>,
      );
      setIsEditing(false);
    } catch {
      setJsonError(
        t({
          id: "approvals.card.invalidJsonError",
          message: "Invalid JSON format. Fix syntax before approving.",
        }),
      );
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-border p-3.5 space-y-2.5",
        className,
      )}
    >
      {/* Header: Connector + Tool + Expiration */}
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold min-w-0">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span className="truncate">
            <Trans id="approvals.card.requiredLabel">Approval Required:</Trans>{" "}
            <span className="font-mono text-foreground">{toolName}</span>
          </span>
          {connectorName && (
            <span className="rounded-md border border-border bg-background/60 px-1.5 py-0.5 text-[10px] font-medium text-foreground">
              {connectorName}
            </span>
          )}
        </div>

        {isPending && countdown && (
          <span
            data-testid="approval-countdown"
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-mono",
              countdown === "Expired"
                ? "bg-destructive/15 text-destructive"
                : "bg-background/70 text-muted-foreground",
            )}
          >
            <Clock className="h-3 w-3" />
            {countdown === "Expired"
              ? t({ id: "approvals.card.expired", message: "Expired" })
              : t({
                  id: "approvals.card.expiresIn",
                  message: `Expires in ${countdown}`,
                })}
          </span>
        )}
      </div>

      {/* Destination / Target Summary */}
      {resolvedTarget && (
        <div className="text-[11px] text-foreground/90 bg-background/50 border border-border/40 rounded-md px-2.5 py-1.5">
          <span className="font-semibold text-muted-foreground">
            <Trans id="approvals.card.targetLabel">Target:</Trans>{" "}
          </span>
          <span className="font-mono">{resolvedTarget}</span>
        </div>
      )}

      {message && (
        <p className="text-xs text-muted-foreground leading-relaxed">{message}</p>
      )}

      {/* Parameters: Read-only or Editable JSON */}
      {isEditing ? (
        <div className="space-y-1.5">
          <label
            htmlFor={`approval-params-${approvalId}`}
            className="block text-[11px] font-semibold text-foreground"
          >
            <Trans id="approvals.card.editParamsLabel">
              Edit Parameters (JSON)
            </Trans>
          </label>
          <Textarea
            id={`approval-params-${approvalId}`}
            aria-label={t({
              id: "approvals.card.editParamsAriaLabel",
              message: "Edit parameters JSON",
            })}
            value={jsonDraft}
            onChange={(e) => {
              setJsonDraft(e.target.value);
              if (jsonError) setJsonError(null);
            }}
            rows={5}
            disabled={isResolving}
            className="font-mono text-[11px] bg-background/90"
          />
          {jsonError && (
            <p
              role="alert"
              className="text-[11px] text-destructive font-medium"
            >
              {jsonError}
            </p>
          )}
        </div>
      ) : (
        parameters &&
        Object.keys(parameters).length > 0 && (
          <pre className="text-[11px] bg-background/70 border border-border/50 rounded-lg p-2 overflow-x-auto max-h-36">
            {JSON.stringify(parameters, null, 2)}
          </pre>
        )
      )}

      {/* Actions or Status */}
      {isPending && onResolve ? (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={isResolving}
            onClick={() => onResolve(approvalId, "APPROVE")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <Trans id="approvals.card.approve">Approve</Trans>
          </button>

          <button
            type="button"
            disabled={isResolving}
            onClick={handleEditAndApprove}
            className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            {isEditing
              ? t({
                  id: "approvals.card.confirmEditApprove",
                  message: "Confirm Edit & Approve",
                })
              : t({
                  id: "approvals.card.editApprove",
                  message: "Edit & Approve",
                })}
          </button>

          {isEditing && (
            <button
              type="button"
              disabled={isResolving}
              onClick={() => {
                setIsEditing(false);
                setJsonError(null);
                setJsonDraft(JSON.stringify(parameters ?? {}, null, 2));
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Trans id="common.cancel">Cancel</Trans>
            </button>
          )}

          <button
            type="button"
            disabled={isResolving}
            onClick={() => onResolve(approvalId, "REJECT")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            <Trans id="approvals.card.reject">Reject</Trans>
          </button>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">
          <Trans id="approvals.card.statusLabel">Status:</Trans>{" "}
          <span className="font-medium">{status}</span>
        </div>
      )}
    </div>
  );
};

export default ApprovalCard;
