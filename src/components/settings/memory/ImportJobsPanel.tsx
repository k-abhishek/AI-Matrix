import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  History,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from '../../ui/sonner';
import Card from '../../ui/Card';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import LoadingSpinner from '../../ui/LoadingSpinner';
import {
  isImportJobActive,
  useCancelMemoryImport,
  useDeleteMemoryImport,
  useMemoryImportJob,
  useMemoryImports,
} from '../../../hooks/useMemory';
import type { MemoryImportJob, MemoryImportJobStatus } from '../../../types';
import { cn } from '../../../utils/cn';

function getStatusBadgeProps(status: MemoryImportJobStatus): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  const upper = String(status).toUpperCase();
  if (upper === 'COMPLETED') {
    return {
      label: 'COMPLETED',
      className: 'bg-success/10 text-success border-success/25',
      icon: <CheckCircle2 className="h-3 w-3" />,
    };
  }
  if (upper === 'AWAITING_APPROVAL') {
    return {
      label: 'AWAITING_APPROVAL',
      className: 'bg-warning/10 text-warning border-warning/25',
      icon: <Clock className="h-3 w-3" />,
    };
  }
  if (upper === 'FAILED') {
    return {
      label: 'FAILED',
      className: 'bg-destructive/10 text-destructive border-destructive/20',
      icon: <AlertCircle className="h-3 w-3" />,
    };
  }
  if (upper === 'CANCELLED') {
    return {
      label: 'CANCELLED',
      className: 'bg-muted text-muted-foreground border-border',
      icon: <XCircle className="h-3 w-3" />,
    };
  }
  return {
    label: upper,
    className: 'bg-primary/10 text-primary border-primary/20',
    icon: <RefreshCw className="h-3 w-3 animate-spin" />,
  };
}

export interface ImportJobsPanelProps {
  selectedJobId: string | null;
  onSelectJob: (jobId: string | null) => void;
}

export const ImportJobsPanel: React.FC<ImportJobsPanelProps> = ({
  selectedJobId,
  onSelectJob,
}) => {
  const { data: jobs = [], isLoading, refetch, isFetching } = useMemoryImports();
  const { data: activeJobDetail } = useMemoryImportJob(selectedJobId);
  const cancelMutation = useCancelMemoryImport();
  const deleteMutation = useDeleteMemoryImport();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const mergedJobs: MemoryImportJob[] = jobs.map((job) =>
    activeJobDetail && activeJobDetail.importJobId === job.importJobId
      ? { ...job, ...activeJobDetail }
      : job
  );

  const handleCancel = async (importJobId: string) => {
    try {
      await cancelMutation.mutateAsync(importJobId);
      toast.success('Import job cancelled.');
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to cancel import job.');
    }
  };

  const handleDelete = async (importJobId: string) => {
    try {
      await deleteMutation.mutateAsync(importJobId);
      toast.success('Import data deleted.');
      setConfirmDeleteId(null);
      if (selectedJobId === importJobId) {
        onSelectJob(null);
      }
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to delete import data.');
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Import Progress & History
            </h2>
            <p className="text-xs text-muted-foreground">
              Track scanning progress, candidate counts, and manage past imports.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="gap-1.5"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <LoadingSpinner />
        </div>
      ) : mergedJobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/10 p-6 text-center text-xs text-muted-foreground">
          No memory imports yet. Upload an export file above to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {mergedJobs.map((job) => {
            const badge = getStatusBadgeProps(job.status);
            const isSelected = selectedJobId === job.importJobId;
            const upperStatus = String(job.status).toUpperCase();
            const canCancel =
              isImportJobActive(job.status) || upperStatus === 'AWAITING_APPROVAL';
            const canReview =
              upperStatus === 'AWAITING_APPROVAL' || job.totalCandidates > 0;

            return (
              <div
                key={job.importJobId}
                className={cn(
                  'rounded-xl border p-4 transition-colors space-y-3',
                  isSelected
                    ? 'border-primary bg-primary/5'
                    : 'border-border bg-card hover:bg-accent/20'
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {job.filename}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn('gap-1 text-[10px] font-semibold', badge.className)}
                      >
                        {badge.icon}
                        {badge.label}
                      </Badge>
                      {job.provider && (
                        <Badge variant="secondary" className="text-[10px]">
                          {job.provider}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Job ID: {job.importJobId}
                      {job.createdAt
                        ? ` • Started ${new Date(job.createdAt).toLocaleString()}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canReview && (
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() => onSelectJob(job.importJobId)}
                        className="gap-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {isSelected ? 'Reviewing' : 'Review Candidates'}
                      </Button>
                    )}

                    {canCancel && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={cancelMutation.isPending}
                        onClick={() => handleCancel(job.importJobId)}
                        className="gap-1.5"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    )}

                    {confirmDeleteId === job.importJobId ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          disabled={deleteMutation.isPending}
                          onClick={() => handleDelete(job.importJobId)}
                        >
                          Confirm Delete
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Keep
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete import ${job.filename}`}
                        onClick={() => setConfirmDeleteId(job.importJobId)}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Import Data
                      </Button>
                    )}
                  </div>
                </div>

                {/* Counts grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Files Scanned</div>
                    <div className="text-xs font-semibold text-foreground">
                      {job.filesScanned}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Total Candidates</div>
                    <div className="text-xs font-semibold text-foreground">
                      {job.totalCandidates}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Duplicates</div>
                    <div className="text-xs font-semibold text-foreground">
                      {job.duplicateCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Conflicts</div>
                    <div className="text-xs font-semibold text-warning">
                      {job.conflictCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Rejected</div>
                    <div className="text-xs font-semibold text-muted-foreground">
                      {job.rejectedCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                    <div className="text-[10px] text-muted-foreground">Imported</div>
                    <div className="text-xs font-semibold text-success">
                      {job.importedCount}
                    </div>
                  </div>
                </div>

                {job.errorMessage && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {job.errorMessage}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

export default ImportJobsPanel;
