import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { ThinkingOrb, type OrbState } from "thinking-orbs";
import {
  type ApprovalAction,
  ChatMessage,
  type IChatCitation,
} from "../../types";
import { cn } from "../../utils";
import { MarkdownRenderer } from "./MarkdownRenderer";
import VerticalStepper from "../ui/vertical-stepper";
import ApprovalCard from "../approvals/ApprovalCard";
import MatrixLogo from "../MatrixLogo";

export interface AssistantMessageProps {
  message: ChatMessage;
  className?: string;
  isStreaming?: boolean;
  onResolveApproval?: (
    approvalId: string,
    actionOrApproved: ApprovalAction | boolean,
    editedParameters?: Record<string, unknown>,
  ) => void;
  isResolvingApproval?: boolean;
}

export interface IndexedCitation extends IChatCitation {
  index: number;
}

export function getIndexedCitations(
  citations?: IChatCitation[],
): IndexedCitation[] {
  if (!citations || citations.length === 0) return [];
  return citations
    .map((c, idx) => ({
      ...c,
      index: typeof c.index === "number" && c.index > 0 ? c.index : idx + 1,
    }))
    .sort((a, b) => a.index - b.index);
}

function mapTaskNameToOrbState(taskName: string): OrbState {
  const lower = taskName.toLowerCase();
  if (/search|knowledge base|fetch|retriev|lookup|find/.test(lower)) {
    return "searching";
  }
  if (/connect|approval|auth|wait|sync/.test(lower)) {
    return "connecting";
  }
  if (/draft|compos|writ|synthesiz|summariz|generat/.test(lower)) {
    return "composing";
  }
  if (/think|analyz|solv|reason|plan|evaluat/.test(lower)) {
    return "solving";
  }
  if (/listen|stream|receiv|audio/.test(lower)) {
    return "listening";
  }
  if (/weav|integrat|combin|merg/.test(lower)) {
    return "weaving";
  }
  if (/shap|format|structur|render/.test(lower)) {
    return "shaping";
  }
  return "working";
}

function getOrbStatus(message: ChatMessage): {
  state: OrbState;
  paused: boolean;
} {
  const steps = message.statusSteps ?? [];
  const activeStep = steps.find((s) => s.status === "in_progress");
  const hasSteps = steps.length > 0;
  const hasPendingApproval = message.approval?.status === "PENDING";

  if (activeStep) {
    return {
      state: mapTaskNameToOrbState(activeStep.taskName),
      paused: false,
    };
  }

  const isDone =
    !hasPendingApproval &&
    (hasSteps || Boolean(message.content) || Boolean(message.connectionIssue));

  if (hasSteps) {
    const lastStep = steps[steps.length - 1];
    return {
      state: mapTaskNameToOrbState(lastStep.taskName),
      paused: isDone,
    };
  }

  return {
    state: isDone ? "breathing" : "working",
    paused: isDone,
  };
}

export const AssistantMessage: React.FC<AssistantMessageProps> = ({
  message,
  className,
  isStreaming = false,
  onResolveApproval,
  isResolvingApproval = false,
}) => {
  const approval = message.approval;
  const connectionIssue = message.connectionIssue;
  const orb = getOrbStatus(message);
  const indexedCitations = React.useMemo(
    () => getIndexedCitations(message.citations),
    [message.citations],
  );

  return (
    <div
      className={cn(
        "p-4 rounded-2xl text-sm transition-all text-foreground mr-auto w-fit max-w-5xl",
        className,
      )}
    >
      <div className="flex gap-2">
        {orb.paused ? (
          <MatrixLogo className="rounded-md" />
        ) : (
          <ThinkingOrb
            state={orb.state}
            size={32}
            paused={orb.paused}
            className="shrink-0"
            data-orb-state={orb.state}
            data-orb-paused={String(orb.paused)}
          />
        )}
        <div className="space-y-3 min-w-0">
          {message.statusSteps && message.statusSteps.length > 0 && (
            <VerticalStepper steps={message.statusSteps} />
          )}

          {/* {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {message.toolCalls.map((tc, idx) => (
                <span
                  key={tc.toolCallId || `${tc.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-muted/70 text-muted-foreground border border-border/50"
                >
                  <Wrench className="h-3 w-3 text-primary" />
                  <span>{tc.taskName || tc.name}</span>
                </span>
              ))}
            </div>
          )} */}

          {message.content ? (
            <MarkdownRenderer
              content={message.content}
              citations={indexedCitations}
              isStreaming={isStreaming}
            />
          ) : !approval &&
            !connectionIssue &&
            (!message.statusSteps || message.statusSteps.length === 0) ? (
            <div className="flex items-center space-x-2 text-muted-foreground py-1">
              <div className="h-2 w-2 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
              <div className="h-2 w-2 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
              <div className="h-2 w-2 rounded-full bg-current animate-bounce" />
            </div>
          ) : null}

          {approval && (
            <ApprovalCard
              approvalId={approval.approvalId}
              toolName={approval.toolName}
              connectorName={approval.connectorName}
              targetSummary={approval.targetSummary}
              message={approval.message}
              parameters={approval.parameters}
              expiresAt={approval.expiresAt}
              status={approval.status}
              isResolving={isResolvingApproval}
              onResolve={
                onResolveApproval
                  ? (id, action, editedParams) =>
                      onResolveApproval(id, action, editedParams)
                  : undefined
              }
            />
          )}

          {connectionIssue && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-destructive">
                    {connectionIssue.code === "CONNECTION_EXPIRED"
                      ? "Connection Expired"
                      : "Connection Required"}
                  </div>
                  <p className="text-muted-foreground mt-0.5">
                    {connectionIssue.message}
                  </p>
                </div>
              </div>
              <Link
                to="/connector"
                className="shrink-0 rounded-lg bg-background border border-border px-2.5 py-1 font-medium hover:bg-muted transition-colors"
              >
                Manage Connectors
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
