import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import Card from '../../ui/Card';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import LoadingSpinner from '../../ui/LoadingSpinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../ui/select';
import {
  useApproveAllSafeCandidates,
  useMemoryImportPreview,
  useUpdateImportCandidate,
} from '../../../hooks/useMemory';
import type { ConflictDecision, MemoryImportCandidate } from '../../../types';
import { cn } from '../../../utils/cn';

const DEFAULT_CATEGORIES = [
  'communication_style',
  'response_preferences',
  'working_style',
  'interests',
  'professional_context',
  'fact',
  'preference',
];

function getConflictBadge(decision: ConflictDecision): {
  label: string;
  className: string;
  icon: React.ReactNode;
} {
  switch (decision) {
    case 'NEW_MEMORY':
      return {
        label: 'NEW_MEMORY',
        className: 'bg-success/10 text-success border-success/25',
        icon: <Sparkles className="h-3 w-3" />,
      };
    case 'DUPLICATE':
      return {
        label: 'DUPLICATE',
        className: 'bg-muted text-muted-foreground border-border',
        icon: <Copy className="h-3 w-3" />,
      };
    case 'POTENTIAL_CONFLICT':
      return {
        label: 'POTENTIAL_CONFLICT',
        className: 'bg-warning/10 text-warning border-warning/25',
        icon: <AlertTriangle className="h-3 w-3" />,
      };
    default:
      return {
        label: String(decision),
        className: 'bg-muted text-muted-foreground border-border',
        icon: null,
      };
  }
}

export interface ImportPreviewPanelProps {
  importJobId: string;
  onClose?: () => void;
}

export const ImportPreviewPanel: React.FC<ImportPreviewPanelProps> = ({
  importJobId,
  onClose,
}) => {
  const [page, setPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [conflictFilter, setConflictFilter] = useState<'ALL' | ConflictDecision>('ALL');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState('');

  const { data: preview, isLoading, isFetching } = useMemoryImportPreview(importJobId, {
    page,
    limit: 10,
    category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
    conflictDecision: conflictFilter !== 'ALL' ? conflictFilter : undefined,
  });

  const updateCandidateMutation = useUpdateImportCandidate();
  const approveAllSafeMutation = useApproveAllSafeCandidates();

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    preview?.categories?.forEach((c) => set.add(c));
    preview?.candidates?.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [preview]);

  const startEditing = (candidate: MemoryImportCandidate) => {
    setEditingId(candidate.importId);
    setEditContent(candidate.content);
    setEditCategory(candidate.category);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditContent('');
    setEditCategory('');
  };

  const handleSaveEdit = async (importId: string) => {
    const trimmed = editContent.trim();
    if (!trimmed) {
      toast.error('Memory content cannot be empty.');
      return;
    }

    try {
      await updateCandidateMutation.mutateAsync({
        importJobId,
        importId,
        payload: {
          action: 'edit',
          content: trimmed,
          category: editCategory.trim() || undefined,
        },
      });
      toast.success('Candidate updated.');
      cancelEditing();
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to update candidate.');
    }
  };

  const handleDecision = async (
    importId: string,
    decision: 'approve' | 'reject'
  ) => {
    try {
      await updateCandidateMutation.mutateAsync({
        importJobId,
        importId,
        payload: {
          action: decision,
          status: decision === 'approve' ? 'APPROVED' : 'REJECTED',
        },
      });
      toast.success(
        decision === 'approve' ? 'Memory candidate approved.' : 'Memory candidate rejected.'
      );
    } catch (err) {
      toast.error((err as Error)?.message || `Failed to ${decision} candidate.`);
    }
  };

  const handleApproveAllSafe = async () => {
    try {
      const res = await approveAllSafeMutation.mutateAsync(importJobId);
      toast.success(
        `Approved ${res?.approvedCount ?? 0} safe memories from this import.`
      );
    } catch (err) {
      toast.error((err as Error)?.message || 'Failed to approve safe memories.');
    }
  };

  const candidates = preview?.candidates ?? [];
  const totalPages = preview?.totalPages ?? 1;

  return (
    <Card className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Review Imported Memories
            </h2>
            <p className="text-xs text-muted-foreground">
              Mandatory preview & approval before memories are committed to your AI profile.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleApproveAllSafe}
            disabled={approveAllSafeMutation.isPending}
            className="gap-1.5"
          >
            {approveAllSafeMutation.isPending ? (
              <LoadingSpinner size="sm" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            Approve All Safe
          </Button>
          {onClose && (
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Close Review
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="sm:w-56 space-y-1">
          <label
            htmlFor="preview-category-filter"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Filter by Category
          </label>
          <Select
            value={categoryFilter}
            onValueChange={(value) => {
              setCategoryFilter(value);
              setPage(1);
            }}
          >
            <SelectTrigger id="preview-category-filter" className="h-9 text-xs">
              <SelectValue placeholder="All Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {availableCategories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="sm:w-56 space-y-1">
          <label
            htmlFor="preview-conflict-filter"
            className="text-[11px] font-medium text-muted-foreground"
          >
            Filter by Conflict Decision
          </label>
          <Select
            value={conflictFilter}
            onValueChange={(value) => {
              setConflictFilter(value as 'ALL' | ConflictDecision);
              setPage(1);
            }}
          >
            <SelectTrigger id="preview-conflict-filter" className="h-9 text-xs">
              <SelectValue placeholder="All Decisions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Decisions</SelectItem>
              <SelectItem value="NEW_MEMORY">NEW_MEMORY</SelectItem>
              <SelectItem value="DUPLICATE">DUPLICATE</SelectItem>
              <SelectItem value="POTENTIAL_CONFLICT">POTENTIAL_CONFLICT</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:ml-auto flex items-end text-xs text-muted-foreground">
          {preview ? `${preview.total} candidate${preview.total === 1 ? '' : 's'}` : ''}
          {isFetching && !isLoading ? ' • Updating...' : ''}
        </div>
      </div>

      {/* Candidates list */}
      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <LoadingSpinner />
        </div>
      ) : candidates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/10 p-6 text-center text-xs text-muted-foreground">
          No memory candidates match the current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {candidates.map((candidate) => {
            const conflictBadge = getConflictBadge(candidate.conflictDecision);
            const isEditing = editingId === candidate.importId;
            const upperStatus = String(candidate.status).toUpperCase();

            return (
              <div
                key={candidate.importId}
                className="rounded-xl border border-border bg-card p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={cn('gap-1 text-[10px] font-semibold', conflictBadge.className)}
                    >
                      {conflictBadge.icon}
                      {conflictBadge.label}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {candidate.category}
                    </Badge>
                    <Badge
                      variant={
                        upperStatus === 'APPROVED'
                          ? 'default'
                          : upperStatus === 'REJECTED'
                          ? 'destructive'
                          : 'outline'
                      }
                      className="text-[10px]"
                    >
                      {upperStatus}
                    </Badge>
                    {typeof candidate.confidence === 'number' && (
                      <span className="text-[11px] text-muted-foreground">
                        {Math.round(candidate.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => startEditing(candidate)}
                        aria-label={`Edit candidate ${candidate.importId}`}
                        className="h-7 px-2 text-xs gap-1"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={upperStatus === 'APPROVED' ? 'default' : 'outline'}
                        disabled={updateCandidateMutation.isPending}
                        onClick={() => handleDecision(candidate.importId, 'approve')}
                        aria-label={`Approve candidate ${candidate.importId}`}
                        className="h-7 px-2.5 text-xs gap-1"
                      >
                        <Check className="h-3 w-3" />
                        Approve
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={upperStatus === 'REJECTED' ? 'destructive' : 'outline'}
                        disabled={updateCandidateMutation.isPending}
                        onClick={() => handleDecision(candidate.importId, 'reject')}
                        aria-label={`Reject candidate ${candidate.importId}`}
                        className="h-7 px-2.5 text-xs gap-1"
                      >
                        <X className="h-3 w-3" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-muted-foreground">
                        Memory Content
                      </label>
                      <Textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        rows={3}
                        className="text-xs"
                        aria-label="Edit candidate content"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="space-y-1 sm:w-64">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          Category
                        </label>
                        <Input
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="h-8 text-xs"
                          aria-label="Edit candidate category"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={cancelEditing}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={updateCandidateMutation.isPending}
                          onClick={() => handleSaveEdit(candidate.importId)}
                        >
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-foreground leading-relaxed">
                    {candidate.content}
                  </p>
                )}

                {candidate.existingMemory && (
                  <div className="rounded-lg border border-warning/25 bg-warning/10 px-3 py-2 text-xs">
                    <span className="font-semibold text-warning">
                      Existing memory:{' '}
                    </span>
                    <span className="text-muted-foreground">{candidate.existingMemory}</span>
                  </div>
                )}

                {(candidate.sourceTitle || candidate.sourceDate) && (
                  <p className="text-[11px] text-muted-foreground">
                    {candidate.sourceTitle ? `Source: ${candidate.sourceTitle}` : ''}
                    {candidate.sourceTitle && candidate.sourceDate ? ' • ' : ''}
                    {candidate.sourceDate
                      ? new Date(candidate.sourceDate).toLocaleDateString()
                      : ''}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border/60 pt-4">
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="gap-1"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="gap-1"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};

export default ImportPreviewPanel;
