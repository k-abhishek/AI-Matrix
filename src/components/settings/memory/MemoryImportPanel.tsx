import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileArchive,
  FileText,
  Info,
  Lock,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Card from "../../ui/Card";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import LoadingSpinner from "../../ui/LoadingSpinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import {
  useCreateMemoryImport,
  useMemoryImportProviders,
} from "../../../hooks/useMemory";
import { useAgents } from "../../../hooks/useAgents";
import type { MemoryImportJob, MemoryImportProvider } from "../../../types";
import { cn } from "../../../utils/cn";

const ACCEPTED_EXTENSIONS = [".json", ".jsonl", ".md", ".txt", ".zip"];

const FALLBACK_PROVIDERS: MemoryImportProvider[] = [
  {
    provider: "openai",
    displayName: "ChatGPT / OpenAI",
    exportInstructions:
      "In ChatGPT, go to Settings -> Data Controls -> Export Data, download the ZIP archive, and upload conversations.json, user.json, or the ZIP file.",
  },
  {
    provider: "anthropic",
    displayName: "Claude / Anthropic",
    exportInstructions:
      "In Claude, go to Settings -> Account -> Export Data, download the ZIP archive, and upload conversations.json or the ZIP file.",
  },
  {
    provider: "google",
    displayName: "Gemini / Google",
    exportInstructions:
      "In Google Takeout, select Gemini Apps Activity / Saved Info, export as JSON, and upload the JSON or ZIP file.",
  },
  {
    provider: "generic_json",
    displayName: "Generic JSON / JSONL",
    exportInstructions:
      "Upload a JSON array of memory objects ({ content, category }) or conversation turns ({ messages: [{ role, content }] }).",
  },
  {
    provider: "markdown",
    displayName: "Markdown (.md)",
    exportInstructions:
      "Upload a Markdown file containing bulleted preferences, project notes, or AI instructions.",
  },
  {
    provider: "plain_text",
    displayName: "Plain Text (.txt)",
    exportInstructions:
      "Upload a UTF-8 plain-text file with one memory or preference per line.",
  },
];

function toInstructionList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function isSupportedFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function isBinaryOrZip(filename: string): boolean {
  return filename.toLowerCase().endsWith(".zip");
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read file as base64."));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Failed to read file as text."));
    reader.readAsText(file);
  });
}

export interface MemoryImportPanelProps {
  onImportCreated?: (job: MemoryImportJob) => void;
}

export const MemoryImportPanel: React.FC<MemoryImportPanelProps> = ({
  onImportCreated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { data: apiProviders, isLoading: isProvidersLoading } =
    useMemoryImportProviders();
  const { data: agents = [] } = useAgents();
  const createImportMutation = useCreateMemoryImport();

  const providers = useMemo(() => {
    const source =
      apiProviders && apiProviders.length > 0
        ? apiProviders
        : FALLBACK_PROVIDERS;
    return source.map((provider) => {
      const providerKey = provider.provider ?? provider.id ?? "";
      const displayName = provider.displayName ?? provider.name ?? providerKey;
      const fallback = FALLBACK_PROVIDERS.find(
        (f) => f.provider === providerKey,
      );
      const supportedFormats = toInstructionList(provider.supportedFormats);
      const exportInstructions = toInstructionList(provider.exportInstructions);
      return {
        ...provider,
        provider: providerKey,
        displayName,
        supportedFormats:
          supportedFormats.length > 0
            ? supportedFormats
            : (fallback?.supportedFormats ?? []),
        exportInstructions:
          exportInstructions.length > 0
            ? exportInstructions
            : toInstructionList(fallback?.exportInstructions),
      };
    });
  }, [apiProviders]);

  const [selectedProviderId, setSelectedProviderId] =
    useState<string>("openai");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetAgentId, setTargetAgentId] = useState<string>("__global__");
  const [isDragging, setIsDragging] = useState(false);

  const activeProvider = useMemo(
    () =>
      providers.find((p) => p.provider === selectedProviderId) ?? providers[0],
    [providers, selectedProviderId],
  );

  const handleFileSelected = (file: File | null) => {
    if (!file) return;
    if (!isSupportedFile(file.name)) {
      toast.error(
        `Unsupported file format. Please upload ${ACCEPTED_EXTENSIONS.join(", ")} files.`,
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFileSelected(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a file to import.");
      return;
    }

    try {
      const payload = {
        filename: selectedFile.name,
        provider: activeProvider?.provider,
        targetAgentId:
          targetAgentId !== "__global__" ? targetAgentId : undefined,
        ...(isBinaryOrZip(selectedFile.name)
          ? { contentBase64: await readFileAsBase64(selectedFile) }
          : { contentText: await readFileAsText(selectedFile) }),
      };

      const job = await createImportMutation.mutateAsync(payload);
      const upperStatus = String(job?.status ?? "").toUpperCase();
      if (upperStatus === "COMPLETED") {
        toast.success(`Imported memories from ${selectedFile.name}`);
      } else if (upperStatus === "PARTIALLY_COMPLETED") {
        toast.warning(
          `Partially completed ${selectedFile.name}: ${job.importedCount} imported`,
        );
      } else {
        toast.success(`Import started for ${selectedFile.name}`);
      }
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onImportCreated?.(job);
    } catch (err) {
      toast.error((err as Error)?.message || "Failed to upload memory export.");
    }
  };

  return (
    <Card className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Import from Another AI
            </h2>
            <p className="text-xs text-muted-foreground">
              Upload your exported chat history or notes from ChatGPT, Claude,
              Gemini, or plain files.
            </p>
          </div>
        </div>

        <Badge
          variant="outline"
          className="w-fit gap-1.5 text-[11px] font-medium"
        >
          <Lock className="h-3 w-3 text-success" />
          No provider passwords required
        </Badge>
      </div>

      {/* Privacy assurance banner */}
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <p>
          <span className="font-medium text-foreground">
            Offline file import only:
          </span>{" "}
          AI Matrix never asks for your OpenAI, Anthropic, or Google
          credentials. Export your data directly from the provider—uploads are
          automatically analyzed, deduplicated, and added to your persona and
          memory.
        </p>
      </div>

      {/* Provider selector */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            1. Choose Source Provider
          </label>
          {isProvidersLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <LoadingSpinner size="sm" />
              Loading providers...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {providers.map((provider) => {
            const isSelected = activeProvider?.provider === provider.provider;
            return (
              <button
                key={provider.provider}
                type="button"
                onClick={() => setSelectedProviderId(provider.provider)}
                aria-pressed={isSelected}
                className={cn(
                  "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                    : "border-border bg-card hover:bg-accent/50",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {provider.displayName}
                  </span>
                  {isSelected && (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                  )}
                </div>
                {provider.description && (
                  <p className="text-[11px] text-muted-foreground line-clamp-2">
                    {provider.description}
                  </p>
                )}
                {provider.supportedFormats &&
                  provider.supportedFormats.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {provider.supportedFormats.map((fmt) => (
                        <span
                          key={fmt}
                          className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {fmt}
                        </span>
                      ))}
                    </div>
                  )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Export instructions */}
      {activeProvider && (
        <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span>How to export from {activeProvider?.displayName}</span>
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-muted-foreground">
            {activeProvider?.exportInstructions?.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
          {activeProvider?.privacyNote && (
            <p className="text-[11px] text-muted-foreground border-t border-border/60 pt-2">
              {activeProvider.privacyNote}
            </p>
          )}
        </div>
      )}

      {/* Upload form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            2. Upload Export File (JSON, JSONL, MD, TXT, ZIP)
          </label>

          <div
            onClick={() => {
              if (!selectedFile) {
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors",
              !selectedFile && "cursor-pointer",
              isDragging
                ? "border-primary bg-primary/5"
                : "border-border bg-muted/10 hover:bg-muted/20",
            )}
          >
            <input
              ref={fileInputRef}
              id="memory-import-file"
              type="file"
              accept={ACCEPTED_EXTENSIONS.join(",")}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              className="sr-only"
              aria-label="Upload memory export file"
            />

            {selectedFile ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5 shadow-sm">
                {isBinaryOrZip(selectedFile.name) ? (
                  <FileArchive className="h-5 w-5 text-primary shrink-0" />
                ) : (
                  <FileText className="h-5 w-5 text-primary shrink-0" />
                )}
                <div className="text-left">
                  <p className="text-xs font-semibold text-foreground">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 ml-2"
                  aria-label="Remove selected file"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <>
                <Upload className="h-7 w-7 text-muted-foreground mb-2" />
                <p className="text-xs font-medium text-foreground">
                  Drag and drop your export file here, or{" "}
                  <label
                    htmlFor="memory-import-file"
                    onClick={(e) => e.stopPropagation()}
                    className="text-primary underline-offset-4 hover:underline cursor-pointer"
                  >
                    browse files
                  </label>
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Supported formats: .json, .jsonl, .md, .txt, .zip
                </p>
              </>
            )}
          </div>
        </div>

        {/* Optional Target Agent Scope */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 sm:w-72">
            <label
              htmlFor="memory-target-agent"
              className="text-xs font-medium text-foreground"
            >
              Target Scope (Optional)
            </label>
            <Select value={targetAgentId} onValueChange={setTargetAgentId}>
              <SelectTrigger id="memory-target-agent" className="h-9 text-xs">
                <SelectValue placeholder="All Agents (Personal Memory)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__global__">
                  All Agents (Personal Memory)
                </SelectItem>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            disabled={!selectedFile || createImportMutation.isPending}
            className="gap-2"
          >
            {createImportMutation.isPending ? (
              <>
                <LoadingSpinner size="sm" />
                Uploading & Scanning...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                Start Memory Import
              </>
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
};

export default MemoryImportPanel;
