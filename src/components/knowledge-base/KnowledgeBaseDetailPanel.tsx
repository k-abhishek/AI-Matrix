import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../ui/Card";
import StatusBadge from "../ui/StatusBadge";
import LoadingSpinner from "../ui/LoadingSpinner";
import ErrorMessage from "../ui/ErrorMessage";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import {
  useKnowledgeBase,
  useKnowledgeBaseDocuments,
  useUpdateKnowledgeBase,
  useArchiveKnowledgeBase,
  useIngestTextDocument,
  useDeleteKnowledgeDocument,
  useKnowledgeBaseCrawlRuns,
  useStartKnowledgeBaseCrawl,
  useCancelKnowledgeBaseCrawl,
} from "../../hooks/useKnowledgeBase";
import { sanitizeInput } from "../../utils/sanitize";
import { toast } from "sonner";
import {
  Database,
  FileText,
  Globe,
  Trash2,
  Edit3,
  Check,
  X,
  Plus,
  Loader2,
  Archive,
  ExternalLink,
  Play,
  RotateCcw,
  Square,
  History,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { formatDate, formatBytes } from "../../utils/helpers";
import type { CrawlRun } from "../../types";
import { KnowledgeBaseGovernancePanel } from "./KnowledgeBaseGovernancePanel";

const DOCUMENTS_PAGE_SIZE = 10;

interface KnowledgeBaseDetailPanelProps {
  kbId: string;
  onClose: () => void;
}

export const KnowledgeBaseDetailPanel: React.FC<
  KnowledgeBaseDetailPanelProps
> = ({ kbId, onClose }) => {
  const navigate = useNavigate();
  const { data: kb, isLoading, error } = useKnowledgeBase(kbId);
  const { data: documents, isLoading: isDocsLoading } =
    useKnowledgeBaseDocuments(kbId);

  const updateKb = useUpdateKnowledgeBase();
  const archiveKb = useArchiveKnowledgeBase();
  const ingestDoc = useIngestTextDocument();
  const deleteDoc = useDeleteKnowledgeDocument();
  const startCrawl = useStartKnowledgeBaseCrawl();
  const cancelCrawl = useCancelKnowledgeBaseCrawl();

  const { data: crawlRuns, isLoading: isRunsLoading } =
    useKnowledgeBaseCrawlRuns(kbId, {
      refetchInterval: (query) => {
        const runs = query.state.data as CrawlRun[] | undefined;
        const active = runs?.some(
          (r) => r.status === "RUNNING" || r.status === "PENDING",
        );
        return active ? 3000 : false;
      },
    });

  // Edit KB state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTopK, setEditTopK] = useState("5");
  const [editThreshold, setEditThreshold] = useState("0.5");

  // Ingest document state
  const [showIngestForm, setShowIngestForm] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docUri, setDocUri] = useState("");
  const [docsPage, setDocsPage] = useState(1);

  useEffect(() => {
    if (kb) {
      setEditName(kb.name);
      setEditDescription(kb.description || "");
      setEditTopK(String(kb.retrievalDefaults?.topK ?? 5));
      setEditThreshold(String(kb.retrievalDefaults?.scoreThreshold ?? 0.5));
    }
  }, [kb]);

  useEffect(() => {
    if (error) {
      toast.error(
        (error as Error)?.message || "Failed to load knowledge base details",
      );
    }
  }, [error]);

  useEffect(() => {
    setIsEditing(false);
    setShowIngestForm(false);
    setDocsPage(1);
  }, [kbId]);

  if (isLoading) {
    return (
      <Card className="p-8 flex justify-center">
        <LoadingSpinner />
      </Card>
    );
  }

  if (error || !kb) {
    return (
      <ErrorMessage
        message={
          (error as Error)?.message || "Failed to load knowledge base details"
        }
      />
    );
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedName = sanitizeInput(editName);
    const sanitizedDesc = sanitizeInput(editDescription);
    if (!sanitizedName) {
      toast.error("Knowledge base name cannot be empty.");
      return;
    }

    try {
      await updateKb.mutateAsync({
        kbId: kb.id,
        dto: {
          name: sanitizedName,
          description: sanitizedDesc || undefined,
          retrievalDefaults: {
            topK: Number(editTopK) || 5,
            scoreThreshold: Number(editThreshold) || 0.5,
          },
        },
      });
      toast.success("Knowledge base updated");
      setIsEditing(false);
    } catch (err) {
      toast.error((err as Error)?.message || "Failed to update knowledge base");
    }
  };

  const handleArchive = async () => {
    try {
      await archiveKb.mutateAsync(kb.id);
      toast.success("Knowledge base archived");
      onClose();
    } catch (err) {
      toast.error(
        (err as Error)?.message || "Failed to archive knowledge base",
      );
    }
  };

  const handleIngestDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const sanitizedTitle = sanitizeInput(docTitle);
    const sanitizedContent = sanitizeInput(docContent);
    const sanitizedUri = sanitizeInput(docUri);

    if (!sanitizedTitle || !sanitizedContent) {
      toast.error("Document title and content are required.");
      return;
    }

    try {
      await ingestDoc.mutateAsync({
        kbId: kb.id,
        dto: {
          title: sanitizedTitle,
          content: sanitizedContent,
          uri: sanitizedUri || undefined,
        },
      });
      toast.success("Document ingested successfully");
      setDocTitle("");
      setDocContent("");
      setDocUri("");
      setShowIngestForm(false);
    } catch (err) {
      toast.error((err as Error)?.message || "Failed to ingest document");
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteDoc.mutateAsync({ kbId: kb.id, docId });
      toast.success("Document deleted");
    } catch (err) {
      toast.error((err as Error)?.message || "Failed to delete document");
    }
  };

  const isWorkspaceScope = kb.scope === "WORKSPACE";
  const totalDocs = documents?.length ?? 0;
  const totalDocsPages = Math.max(
    1,
    Math.ceil(totalDocs / DOCUMENTS_PAGE_SIZE),
  );
  const currentDocsPage = Math.min(docsPage, totalDocsPages);
  const docsStartIndex = (currentDocsPage - 1) * DOCUMENTS_PAGE_SIZE;
  const paginatedDocuments = (documents ?? []).slice(
    docsStartIndex,
    docsStartIndex + DOCUMENTS_PAGE_SIZE,
  );

  return (
    <Card className="border-primary/30 bg-card/95 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-foreground">
              {kb.name}
            </h3>
            {/* <StatusBadge
              status={kb.scope}
              variant={kb.scope === 'PLATFORM' ? 'info' : 'success'}
            />
            <StatusBadge
              status={kb.status}
              variant={kb.status === 'ACTIVE' ? 'success' : 'warning'}
            /> */}
          </div>
          {kb.description && (
            <p className="text-xs text-muted-foreground">{kb.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground pt-1">
            <span className="font-mono">Collection: {kb.qdrantCollection}</span>
            <span>Documents: {kb._count?.documents ?? 0}</span>
            <span>Crawlers: {kb._count?.crawlers ?? 0}</span>
            <span>
              Defaults: topK={kb.retrievalDefaults?.topK ?? 5}, threshold=
              {kb.retrievalDefaults?.scoreThreshold ?? 0.5}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isWorkspaceScope && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing((prev) => !prev)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleArchive}
                disabled={archiveKb.isPending}
                className="text-destructive hover:text-destructive"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close detail panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Inline Edit Form */}
      {isEditing && isWorkspaceScope && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-lg border border-border bg-muted/30 p-4 space-y-3"
        >
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Update Knowledge Base
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Top K</label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={editTopK}
                  onChange={(e) => setEditTopK(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Threshold</label>
                <Input
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={editThreshold}
                  onChange={(e) => setEditThreshold(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Description</label>
            <Textarea
              rows={2}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={updateKb.isPending}>
              {updateKb.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Save Changes
            </Button>
          </div>
        </form>
      )}

      <KnowledgeBaseGovernancePanel
        kbId={kb.id}
        scope={kb.scope}
        documents={documents}
      />

      {((Array.isArray((kb as any).crawlers) &&
        (kb as any).crawlers.length > 0) ||
        (crawlRuns && crawlRuns.length > 0)) && (
        <Card className="p-4 mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Globe className="h-4 w-4 text-primary" />
              <span>Website Crawler Source</span>
            </div>
            {(() => {
              const isAnyRunning =
                Boolean((kb as any).crawlers?.some((c: any) => c.isRunning)) ||
                Boolean(
                  crawlRuns?.some(
                    (r) => r.status === "RUNNING" || r.status === "PENDING",
                  ),
                );

              return (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await startCrawl.mutateAsync({
                          kbId: kb.id,
                          full: false,
                        });
                        toast.success(`Crawl started for ${kb.name}`);
                      } catch (err: any) {
                        toast.error(err?.message || "Failed to start crawl");
                      }
                    }}
                    disabled={isAnyRunning || startCrawl.isPending}
                  >
                    <Play className="h-3.5 w-3.5" />
                    {isAnyRunning ? "Crawling..." : "Start Crawl"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await startCrawl.mutateAsync({
                          kbId: kb.id,
                          full: true,
                        });
                        toast.success(`Full crawl started for ${kb.name}`);
                      } catch (err: any) {
                        toast.error(
                          err?.message || "Failed to start full crawl",
                        );
                      }
                    }}
                    disabled={isAnyRunning || startCrawl.isPending}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Full Crawl
                  </Button>
                  {isAnyRunning && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await cancelCrawl.mutateAsync(kb.id);
                          toast.success("Crawl cancellation requested");
                        } catch (err: any) {
                          toast.error(err?.message || "Failed to cancel crawl");
                        }
                      }}
                      disabled={cancelCrawl.isPending}
                      className="text-destructive hover:text-destructive"
                    >
                      <Square className="h-3.5 w-3.5" />
                      Cancel Crawl
                    </Button>
                  )}
                </div>
              );
            })()}
          </div>

          {Array.isArray((kb as any).crawlers) &&
            (kb as any).crawlers.map((crawler: any) => (
              <div
                key={crawler.id}
                className="rounded-lg border border-border/60 bg-muted/30 p-3 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">
                    {crawler.name}
                  </p>
                  <p className="text-muted-foreground font-mono truncate">
                    {crawler.sitemapUrl || "Inline Sitemap XML"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate(`/knowledge-base/${crawler.id}`)}
                  className="shrink-0"
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1" />
                  Crawl Logs
                </Button>
              </div>
            ))}
        </Card>
      )}

      {/* Documents Section */}
      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            Documents ({documents?.length ?? 0})
          </h4>
          {isWorkspaceScope && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowIngestForm((prev) => !prev)}
            >
              <Plus className="h-3.5 w-3.5" />
              Ingest Text
            </Button>
          )}
        </div>

        {showIngestForm && isWorkspaceScope && (
          <form
            onSubmit={handleIngestDocument}
            className="rounded-lg border border-border bg-muted/30 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Document Title <span className="text-destructive">*</span>
                </label>
                <Input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g., Security Policy FAQ"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Source URI (optional)
                </label>
                <Input
                  value={docUri}
                  onChange={(e) => setDocUri(e.target.value)}
                  placeholder="https://docs.example.com/faq"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">
                Content <span className="text-destructive">*</span>
              </label>
              <Textarea
                rows={4}
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                placeholder="Paste plain text or markdown content to index..."
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowIngestForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={ingestDoc.isPending}>
                {ingestDoc.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Ingest Document
              </Button>
            </div>
          </form>
        )}

        {isDocsLoading ? (
          <div className="flex justify-center py-4">
            <LoadingSpinner />
          </div>
        ) : documents && documents.length > 0 ? (
          <div className="space-y-3">
            <div className="divide-y divide-border rounded-lg border border-border">
              {paginatedDocuments.map((doc) => {
                const hasSafeUri = Boolean(
                  doc.uri && /^https?:\/\//i.test(doc.uri),
                );
                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        {hasSafeUri && doc.uri ? (
                          <a
                            href={doc.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-primary hover:underline truncate inline-flex items-center gap-1"
                            title={doc.uri}
                          >
                            <span className="truncate">{doc.title}</span>
                            {/* <ExternalLink className="h-3 w-3 shrink-0" /> */}
                          </a>
                        ) : (
                          <span className="font-medium text-foreground truncate">
                            {doc.title}
                          </span>
                        )}
                        {/* <StatusBadge
                          status={doc.status}
                          variant={
                            doc.status === "ACTIVE"
                              ? "success"
                              : doc.status === "FAILED" ||
                                  doc.status === "QUARANTINED"
                                ? "error"
                                : "info"
                          }
                        /> */}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span>{doc.sourceType}</span>
                        <span>{doc.chunkCount} chunks</span>
                        <span>{formatDate(doc.createdAt)}</span>
                      </div>
                    </div>
                    {isWorkspaceScope && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteDocument(doc.id)}
                        disabled={deleteDoc.isPending}
                        aria-label={`Delete ${doc.title}`}
                        className="text-muted-foreground hover:text-destructive shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>

            {totalDocsPages > 1 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                <span>
                  Showing {docsStartIndex + 1}-
                  {Math.min(docsStartIndex + DOCUMENTS_PAGE_SIZE, totalDocs)} of{" "}
                  {totalDocs}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDocsPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentDocsPage <= 1}
                    aria-label="Previous documents page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                  <span className="font-mono text-[11px] px-1">
                    Page {currentDocsPage} of {totalDocsPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setDocsPage((prev) => Math.min(totalDocsPages, prev + 1))
                    }
                    disabled={currentDocsPage >= totalDocsPages}
                    aria-label="Next documents page"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border p-4 text-center">
            No documents ingested in this knowledge base yet.
          </p>
        )}
      </div>
    </Card>
  );
};
