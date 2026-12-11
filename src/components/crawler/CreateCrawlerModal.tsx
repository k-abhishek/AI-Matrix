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
import { useCreateKnowledgeBaseWithCrawler } from '../../hooks/useKnowledgeBase';
import { toast } from 'sonner';
import {
  Loader2,
  Globe,
  SlidersHorizontal,
  Plus,
  Code2,
  Link2,
} from 'lucide-react';
import type {
  CreateKnowledgeBaseWithCrawlerDTO,
  CreateKnowledgeBaseWithCrawlerResponse,
} from '../../types';
import { sanitizeInput } from '../../utils/sanitize';

type SitemapSourceMode = 'url' | 'xml';

interface CreateCrawlerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (result: CreateKnowledgeBaseWithCrawlerResponse) => void;
}

export const CreateCrawlerModal: React.FC<CreateCrawlerModalProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sourceMode, setSourceMode] = useState<SitemapSourceMode>('url');
  const [sitemapUrl, setSitemapUrl] = useState('');
  const [sitemapXml, setSitemapXml] = useState('');
  const [includePatterns, setIncludePatterns] = useState('');
  const [excludePatterns, setExcludePatterns] = useState('');
  const [maxPages, setMaxPages] = useState<number>(1000);
  const [maxConcurrency, setMaxConcurrency] = useState<number>(3);
  const [autoStart, setAutoStart] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const createWithCrawler = useCreateKnowledgeBaseWithCrawler();

  const resetForm = () => {
    setName('');
    setDescription('');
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

    const trimmedName = sanitizeInput(name);
    const trimmedDescription = sanitizeInput(description);

    if (!trimmedName) {
      toast.error('Knowledge base name is required.');
      return;
    }

    const payload: CreateKnowledgeBaseWithCrawlerDTO = {
      name: trimmedName,
      description: trimmedDescription || undefined,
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
          ? `Knowledge base "${trimmedName}" created and crawl started`
          : `Knowledge base "${trimmedName}" created`
      );
      resetForm();
      onOpenChange(false);
      onSuccess?.(result);
    } catch (err: any) {
      toast.error(
        err?.message || 'Failed to create knowledge base with crawler. Please check server logs.'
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
      <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <Globe className="h-5 w-5" />
            <DialogTitle>Create Knowledge Base via Website Crawl</DialogTitle>
          </div>
          <DialogDescription>
            Create a knowledge base and configure a website crawler from a Sitemap URL or pasted XML.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Knowledge Base Name */}
          <div className="space-y-1.5">
            <label htmlFor="crawl-kb-name" className="text-xs font-semibold text-foreground">
              Knowledge Base Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="crawl-kb-name"
              type="text"
              placeholder="e.g. Developer Docs"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label htmlFor="crawl-kb-description" className="text-xs font-semibold text-foreground">
              Description <span className="text-muted-foreground font-normal">(Optional)</span>
            </label>
            <Input
              id="crawl-kb-description"
              type="text"
              placeholder="e.g. Official product documentation and API reference"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Sitemap Source Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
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
              <div className="space-y-1">
                <Input
                  type="url"
                  placeholder="https://docs.example.com/sitemap.xml"
                  value={sitemapUrl}
                  onChange={(e) => setSitemapUrl(e.target.value)}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  The XML sitemap index or standard sitemap to discover pages from.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <Textarea
                  rows={5}
                  placeholder={'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://docs.example.com/intro</loc></url>\n</urlset>'}
                  value={sitemapXml}
                  onChange={(e) => setSitemapXml(e.target.value)}
                  className="font-mono text-xs"
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Paste raw sitemap XML when the sitemap is not publicly hosted at a URL.
                </p>
              </div>
            )}
          </div>

          {/* Auto-start crawl immediately */}
          <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={autoStart}
              onChange={(e) => setAutoStart(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            Auto-start crawl immediately
          </label>

          {/* Toggle Advanced Settings */}
          <div className="pt-1">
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
            <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  <label className="font-medium text-foreground">Include Regex Patterns</label>
                  <input
                    type="text"
                    placeholder="^/docs/.*, ^/guides/.*"
                    value={includePatterns}
                    onChange={(e) => setIncludePatterns(e.target.value)}
                    className="w-full rounded border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium text-foreground">Exclude Regex Patterns</label>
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

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={createWithCrawler.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              size="sm"
              disabled={createWithCrawler.isPending}
            >
              {createWithCrawler.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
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

export default CreateCrawlerModal;
