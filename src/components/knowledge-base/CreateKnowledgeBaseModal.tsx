import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import {
  useCreateKnowledgeBase,
  useCreateKnowledgeBaseWithCrawler,
} from '../../hooks/useKnowledgeBase';
import { sanitizeInput } from '../../utils/sanitize';
import { toast } from 'sonner';
import {
  Database,
  Loader2,
  Plus,
  Globe,
  FileText,
  Link2,
  Code2,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CreateKnowledgeBaseWithCrawlerDTO,
  KnowledgeBaseDTO,
} from '../../types';

type CreationMode = 'blank' | 'crawl';
type SitemapSourceMode = 'url' | 'xml';

interface CreateKnowledgeBaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (kb: KnowledgeBaseDTO) => void;
}

export const CreateKnowledgeBaseModal: React.FC<CreateKnowledgeBaseModalProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [creationMode, setCreationMode] = useState<CreationMode>('blank');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [topK, setTopK] = useState<string>('5');
  const [scoreThreshold, setScoreThreshold] = useState<string>('0.5');

  // Website Crawl fields
  const [sourceMode, setSourceMode] = useState<SitemapSourceMode>('url');
  const [sitemapUrl, setSitemapUrl] = useState('');
  const [sitemapXml, setSitemapXml] = useState('');
  const [includePatterns, setIncludePatterns] = useState('');
  const [excludePatterns, setExcludePatterns] = useState('');
  const [maxPages, setMaxPages] = useState<number>(1000);
  const [maxConcurrency, setMaxConcurrency] = useState<number>(3);
  const [autoStart, setAutoStart] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const createKb = useCreateKnowledgeBase();
  const createWithCrawler = useCreateKnowledgeBaseWithCrawler();
  const isPending = createKb.isPending || createWithCrawler.isPending;

  const resetForm = () => {
    setCreationMode('blank');
    setName('');
    setDescription('');
    setTopK('5');
    setScoreThreshold('0.5');
    setSourceMode('url');
    setSitemapUrl('');
    setSitemapXml('');
    setIncludePatterns('');
    setExcludePatterns('');
    setMaxPages(1000);
    setMaxConcurrency(3);
    setAutoStart(false);
    setShowAdvanced(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const sanitizedName = sanitizeInput(name);
    const sanitizedDescription = sanitizeInput(description);

    if (!sanitizedName) {
      toast.error('Knowledge base name is required.');
      return;
    }

    if (creationMode === 'blank') {
      const parsedTopK = Number(topK);
      const parsedThreshold = Number(scoreThreshold);

      if (Number.isNaN(parsedTopK) || parsedTopK < 1 || parsedTopK > 50) {
        toast.error('Default Top K must be between 1 and 50.');
        return;
      }

      if (Number.isNaN(parsedThreshold) || parsedThreshold < 0 || parsedThreshold > 1) {
        toast.error('Score threshold must be between 0 and 1.');
        return;
      }

      try {
        const created = await createKb.mutateAsync({
          name: sanitizedName,
          description: sanitizedDescription || undefined,
          retrievalDefaults: {
            topK: parsedTopK,
            scoreThreshold: parsedThreshold,
          },
        });
        toast.success(`Knowledge base "${created.name}" created`);
        resetForm();
        onOpenChange(false);
        onSuccess?.(created);
      } catch (err) {
        toast.error((err as Error)?.message || 'Failed to create knowledge base.');
      }
      return;
    }

    // Unified Website Crawl creation
    const payload: CreateKnowledgeBaseWithCrawlerDTO = {
      name: sanitizedName,
      description: sanitizedDescription || undefined,
      includePatterns: includePatterns
        .split(',')
        .map((p) => sanitizeInput(p))
        .filter(Boolean),
      excludePatterns: excludePatterns
        .split(',')
        .map((p) => sanitizeInput(p))
        .filter(Boolean),
      maxPages: Number(maxPages) || 1000,
      maxConcurrency: Number(maxConcurrency) || 3,
      autoStart,
    };

    if (sourceMode === 'url') {
      const trimmedSitemapUrl = sanitizeInput(sitemapUrl);
      if (!trimmedSitemapUrl) {
        toast.error('Sitemap URL is required.');
        return;
      }
      try {
        new URL(trimmedSitemapUrl);
      } catch {
        toast.error('Please enter a valid Sitemap URL (e.g. https://example.com/sitemap.xml).');
        return;
      }
      payload.sitemapUrl = trimmedSitemapUrl;
    } else {
      const trimmedXml = sitemapXml.trim();
      if (!trimmedXml) {
        toast.error('Sitemap XML content is required.');
        return;
      }
      payload.sitemapXml = trimmedXml;
    }

    try {
      const result = await createWithCrawler.mutateAsync(payload);
      toast.success(
        autoStart
          ? `Knowledge base "${sanitizedName}" created and crawl started`
          : `Knowledge base "${sanitizedName}" created`
      );
      resetForm();
      onOpenChange(false);
      if (result?.knowledgeBase) {
        onSuccess?.(result.knowledgeBase);
      }
    } catch (err) {
      toast.error(
        (err as Error)?.message || 'Failed to create knowledge base with website crawler.'
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) resetForm();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <DialogHeader className="pr-8 space-y-1.5">
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary shrink-0" />
            Create Knowledge Base
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Create a workspace knowledge base for documents or import pages directly from a website sitemap.
          </DialogDescription>
        </DialogHeader>

        {/* Source Type Selector */}
        <div
          role="tablist"
          aria-label="Knowledge base source type"
          className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-muted/40 p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={creationMode === 'blank'}
            onClick={() => {
              setCreationMode('blank');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
              creationMode === 'blank'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Documents / Blank
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={creationMode === 'crawl'}
            onClick={() => {
              setCreationMode('crawl');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
              creationMode === 'crawl'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Website Crawl
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="kb-name" className="block text-xs font-medium text-foreground">
              Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="kb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                creationMode === 'crawl'
                  ? 'e.g., Developer Docs'
                  : 'e.g., Product Documentation'
              }
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="kb-description" className="block text-xs font-medium text-foreground">
              Description
            </label>
            <Textarea
              id="kb-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what knowledge this collection holds..."
              rows={2}
            />
          </div>

          {creationMode === 'blank' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="kb-topk" className="block text-xs font-medium text-foreground">
                  Default Top K
                </label>
                <Input
                  id="kb-topk"
                  type="number"
                  min={1}
                  max={50}
                  value={topK}
                  onChange={(e) => setTopK(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="kb-threshold" className="block text-xs font-medium text-foreground">
                  Score Threshold (0-1)
                </label>
                <Input
                  id="kb-threshold"
                  type="number"
                  min={0}
                  max={1}
                  step={0.05}
                  value={scoreThreshold}
                  onChange={(e) => setScoreThreshold(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">
                    Sitemap Source <span className="text-destructive">*</span>
                  </span>
                  <div
                    role="tablist"
                    aria-label="Sitemap source mode"
                    className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={sourceMode === 'url'}
                      onClick={() => setSourceMode('url')}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                        sourceMode === 'url'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Link2 className="h-3 w-3" />
                      Sitemap URL
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={sourceMode === 'xml'}
                      onClick={() => setSourceMode('xml')}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                        sourceMode === 'xml'
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Code2 className="h-3 w-3" />
                      Paste Sitemap XML
                    </button>
                  </div>
                </div>

                {sourceMode === 'url' ? (
                  <Input
                    type="url"
                    placeholder="https://docs.example.com/sitemap.xml"
                    value={sitemapUrl}
                    onChange={(e) => setSitemapUrl(e.target.value)}
                    required
                  />
                ) : (
                  <Textarea
                    rows={4}
                    placeholder={'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://docs.example.com/intro</loc></url>\n</urlset>'}
                    value={sitemapXml}
                    onChange={(e) => setSitemapXml(e.target.value)}
                    className="font-mono text-xs"
                    required
                  />
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoStart}
                  onChange={(e) => setAutoStart(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                Auto-start crawl immediately
              </label>

              <div>
                <button
                  type="button"
                  onClick={() => setShowAdvanced(!showAdvanced)}
                  className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline focus:outline-none"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {showAdvanced ? 'Hide Advanced Options' : 'Show Advanced Options'}
                </button>
              </div>

              {showAdvanced && (
                <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-medium text-foreground">Max Pages</label>
                      <input
                        type="number"
                        min="1"
                        max="50000"
                        value={maxPages}
                        onChange={(e) => setMaxPages(Number(e.target.value))}
                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-foreground">Concurrency</label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={maxConcurrency}
                        onChange={(e) => setMaxConcurrency(Number(e.target.value))}
                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-medium text-foreground">Include Patterns</label>
                      <input
                        type="text"
                        placeholder="^/docs/.*, ^/guides/.*"
                        value={includePatterns}
                        onChange={(e) => setIncludePatterns(e.target.value)}
                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-medium text-foreground">Exclude Patterns</label>
                      <input
                        type="text"
                        placeholder="^/archive/.*, \.pdf$"
                        value={excludePatterns}
                        onChange={(e) => setExcludePatterns(e.target.value)}
                        className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="pt-4 border-t border-border gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={isPending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Create Knowledge Base
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
