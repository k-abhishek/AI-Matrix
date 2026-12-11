import React, { memo } from 'react';
import Card from '../ui/Card';
import StatusBadge from '../ui/StatusBadge';
import LoadingSpinner from '../ui/LoadingSpinner';
import { Button } from '../ui/button';
import {
  useGuardrailsApprovals,
  useResolveGuardrailApproval,
} from '../../hooks/useGuardrails';
import { formatDate } from '../../utils/helpers';
import { toast } from 'sonner';
import { AlertTriangle, Check, X } from 'lucide-react';

export const PendingApprovalsSection: React.FC = memo(() => {
  const { data: approvals, isLoading: isApprovalsLoading } =
    useGuardrailsApprovals('PENDING');
  const resolveApproval = useResolveGuardrailApproval();

  const handleResolveApproval = async (
    approvalId: string,
    approved: boolean
  ) => {
    try {
      await resolveApproval.mutateAsync({ approvalId, approved });
      toast.success(
        approved ? 'Tool execution approved' : 'Tool execution rejected'
      );
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to resolve approval');
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">
            Pending Tool Approvals ({approvals?.length ?? 0})
          </h2>
        </div>
      </div>

      {isApprovalsLoading ? (
        <div className="flex justify-center py-6">
          <LoadingSpinner />
        </div>
      ) : approvals && approvals.length > 0 ? (
        <div className="divide-y divide-border">
          {approvals.map((approval) => (
            <div
              key={approval.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {approval.toolName}
                  </span>
                  {approval.riskLevel && (
                    <StatusBadge
                      status={approval.riskLevel}
                      variant="warning"
                    />
                  )}
                  <StatusBadge status={approval.status} variant="info" />
                </div>
                {approval.reason && (
                  <p className="text-xs text-muted-foreground">
                    {approval.reason}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Requested {formatDate(approval.createdAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleResolveApproval(approval.id, false)}
                  disabled={resolveApproval.isPending}
                  className="text-destructive hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleResolveApproval(approval.id, true)}
                  disabled={resolveApproval.isPending}
                >
                  <Check className="h-3.5 w-3.5" />
                  Approve
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-4 text-center">
          No pending tool approvals.
        </p>
      )}
    </Card>
  );
});

PendingApprovalsSection.displayName = 'PendingApprovalsSection';
