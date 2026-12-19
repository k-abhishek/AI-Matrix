import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Trans, useLingui } from "@lingui/react/macro";
import Card from "../components/ui/Card";
import StatusBadge from "../components/ui/StatusBadge";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import ErrorMessage from "../components/ui/ErrorMessage";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import PageHeader from "../components/ui/PageHeader";
import { CreateKnowledgeBaseModal } from "../components/knowledge-base/CreateKnowledgeBaseModal";
import {
  useCrawlers,
  useCrawlerMetrics,
  useKnowledgeBases,
} from "../hooks/useKnowledgeBase";
import { sanitizeInput } from "../utils/sanitize";
import {
  BookOpen,
  Search,
  ArrowRight,
  FileText,
  Sparkles,
  Plus,
  Globe,
  Clock,
  Database,
} from "lucide-react";
import { formatDate, formatBytes } from "../utils/helpers";
import type { Crawler, KnowledgeBaseDTO } from "../types";

const CrawlerCardItem: React.FC<{
  crawler: Crawler;
  onClick: () => void;
}> = ({ crawler, onClick }) => {
  const { data: metrics } = useCrawlerMetrics(crawler.id);

  return (
    <Card className="cursor-pointer transition-all hover:shadow-md hover:border-primary/50 relative overflow-hidden group">
      <div
        onClick={onClick}
        className="flex flex-col h-full justify-between space-y-4"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary truncate">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[200px]">
                {crawler.baseUrl || new URL(crawler.sitemapUrl).hostname}
              </span>
            </span>
            <StatusBadge
              status={
                crawler.isRunning
                  ? "RUNNING"
                  : crawler.enabled
                    ? "ACTIVE"
                    : "IDLE"
              }
              variant={
                crawler.isRunning
                  ? "info"
                  : crawler.enabled
                    ? "success"
                    : "info"
              }
            />
          </div>

          <h3 className="mt-2.5 font-semibold text-sm text-foreground group-hover:text-primary transition-colors leading-snug">
            {crawler.name}
          </h3>

          <p className="mt-1 text-xs text-muted-foreground truncate font-mono">
            {crawler.sitemapUrl}
          </p>

          {/* Metrics summary */}
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-2.5 text-center text-xs">
            <div>
              <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                Pages
              </span>
              <span className="font-bold text-foreground font-mono">
                {metrics?.totalPages ?? crawler._count?.crawledPages ?? 0}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                Chunks
              </span>
              <span className="font-bold text-foreground font-mono">
                {metrics?.totalChunks ?? 0}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase font-semibold text-muted-foreground">
                Storage
              </span>
              <span className="font-bold text-foreground font-mono">
                {formatBytes(
                  metrics?.storage?.currentUsageBytes ??
                    metrics?.totalBytes ??
                    0,
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-border flex items-center justify-between text-xs font-medium text-primary">
          <span className="flex items-center gap-1 text-muted-foreground text-[11px]">
            <Clock className="h-3 w-3" />
            {metrics?.lastCrawledAt
              ? `Crawled ${formatDate(metrics.lastCrawledAt)}`
              : "Not crawled yet"}
          </span>
          <span className="flex items-center gap-1 text-primary group-hover:translate-x-0.5 transition-transform">
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </Card>
  );
};

export const KnowledgeBasePage: React.FC = () => {
  const { t } = useLingui();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateKbModalOpen, setIsCreateKbModalOpen] = useState(false);

  const {
    data: knowledgeBases,
    isLoading: isKbsLoading,
    error: kbsError,
  } = useKnowledgeBases();

  useEffect(() => {
    if (kbsError) {
      toast.error(
        (kbsError as Error)?.message || "Failed to fetch knowledge bases",
      );
    }
  }, [kbsError]);

  const normalizedQuery = sanitizeInput(searchQuery).toLowerCase();

  const filteredKnowledgeBases = (knowledgeBases || []).filter(
    (kb: KnowledgeBaseDTO) => {
      if (!normalizedQuery) return true;
      return (
        kb.name.toLowerCase().includes(normalizedQuery) ||
        (kb.description &&
          kb.description.toLowerCase().includes(normalizedQuery)) ||
        kb.scope.toLowerCase().includes(normalizedQuery)
      );
    },
  );

  return (
    <div className="flex-1 p-6 md:p-8 space-y-10 max-w-6xl mx-auto w-full">
      {/* Header Banner */}
      <PageHeader
        icon={BookOpen}
        eyebrow={t({
          id: "knowledgeBase.eyebrow",
          message: "Documentation & Knowledge Base",
        })}
        title={t({ id: "knowledgeBase.title", message: "Knowledge Base" })}
        description={t({
          id: "knowledgeBase.description",
          message:
            "Manage knowledge base to index online documentation and knowledge resources directly into your vector database for AI search and RAG workflows.",
        })}
      />

      {/* Search Input & Action Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-lg">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t({
              id: "knowledgeBase.searchPlaceholder",
              message: "Search knowledge bases, crawlers, and docs...",
            })}
            className="pl-10"
          />
        </div>

        <Button
          onClick={() => setIsCreateKbModalOpen(true)}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>
            <Trans id="knowledgeBase.newButton">New Knowledge Base</Trans>
          </span>
        </Button>
      </div>

      {/* Knowledge Bases Section (/api/knowledge-bases) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Knowledge Bases ({filteredKnowledgeBases.length})
          </h2>
        </div>

        {isKbsLoading ? (
          <div className="flex justify-center p-8">
            <LoadingSpinner />
          </div>
        ) : kbsError ? (
          <ErrorMessage
            message={
              (kbsError as Error)?.message || "Failed to fetch knowledge bases"
            }
          />
        ) : filteredKnowledgeBases.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredKnowledgeBases.map((kb) => (
              <Card
                key={kb.id}
                className="cursor-pointer transition-all hover:shadow-md hover:border-primary/50 group"
              >
                <div
                  onClick={() => navigate(`/knowledge-base/kb/${kb.id}`)}
                  className="flex flex-col h-full justify-between space-y-3"
                >
                    <div className="space-y-2">
                      {/* <div className="flex items-center justify-between gap-2">
                        <StatusBadge
                          status={kb.scope}
                          variant={kb.scope === "PLATFORM" ? "info" : "success"}
                        />
                        <StatusBadge
                          status={kb.status}
                          variant={
                            kb.status === "ACTIVE" ? "success" : "warning"
                          }
                        />
                      </div> */}
                      <h3 className="font-semibold text-sm text-foreground leading-snug">
                        {kb.name}
                      </h3>
                      <p className="text-[11px] font-mono text-muted-foreground truncate">
                        {kb.scope}
                      </p>
                      {(kb as any).crawlers?.[0] && (
                        <p className="text-xs text-primary/90 truncate inline-flex items-center gap-1">
                          <Globe className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {(kb as any).crawlers[0].baseUrl}
                          </span>
                        </p>
                      )}
                      {kb.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {kb.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {kb._count?.documents ?? 0} docs
                        {(kb as any).crawlers?.[0]?.crawlRuns?.[0]
                          ? ` · ${(kb as any).crawlers[0].crawlRuns[0].status}`
                          : ""}
                      </span>
                      <span className="text-primary font-medium inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        View Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Card>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center space-y-2">
            <p className="text-xs text-muted-foreground">
              {normalizedQuery
                ? "No knowledge bases match your search query."
                : "No knowledge bases found. Create one to ingest documents and test guardrail-verified retrieval."}
            </p>
            {!normalizedQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateKbModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Knowledge Base</span>
              </Button>
            )}
          </div>
        )}

      </div>

      {/* Create Knowledge Base Modal (supports Blank/Documents & Website Crawl) */}
      <CreateKnowledgeBaseModal
        open={isCreateKbModalOpen}
        onOpenChange={setIsCreateKbModalOpen}
        onSuccess={(kb) => {
          navigate(`/knowledge-base/kb/${kb.id}`);
        }}
      />
    </div>
  );
};

export default KnowledgeBasePage;
