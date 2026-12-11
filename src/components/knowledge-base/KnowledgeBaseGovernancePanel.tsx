import React, { useState, useEffect, useCallback } from "react";
import { useOrganization } from "@clerk/react";
import { toast } from "sonner";
import { kbApi } from "../../api/knowledgeBase";
import Card from "../ui/Card";
import StatusBadge from "../ui/StatusBadge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Upload,
  RefreshCw,
  Users,
  Activity,
  History,
  Trash2,
  Loader2,
} from "lucide-react";

interface KnowledgeBaseGovernancePanelProps {
  kbId: string;
  scope?: string;
  documents?: Array<{ id: string; title: string; status: string }>;
  onRefreshDocuments?: () => void;
}

export const KnowledgeBaseGovernancePanel: React.FC<
  KnowledgeBaseGovernancePanelProps
> = ({ kbId, scope, documents = [], onRefreshDocuments }) => {
  const { organization, membership } = useOrganization();
  const canManage =
    scope !== "PLATFORM" &&
    (!organization ||
      membership?.role === "org:admin" ||
      membership?.role === "org:editor");

  const [uploading, setUploading] = useState(false);
  const [health, setHealth] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [newMemberId, setNewMemberId] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<
    "ADMIN" | "EDITOR" | "VIEWER"
  >("VIEWER");
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [versions, setVersions] = useState<any[]>([]);
  const [reindexing, setReindexing] = useState(false);

  const loadGovernance = useCallback(async () => {
    try {
      const [h, m] = await Promise.all([
        kbApi.getIndexingHealth(kbId).catch(() => null),
        kbApi.listMembers(kbId).catch(() => []),
      ]);
      setHealth(h);
      setMembers(m);
    } catch {
      // Ignore transient errors
    }
  }, [kbId]);

  useEffect(() => {
    loadGovernance();
  }, [loadGovernance]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || "");
          const idx = res.indexOf(",");
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });

      await kbApi.uploadFile(kbId, {
        title: file.name,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        contentBase64: base64,
      });
      toast.success(`Uploaded '${file.name}' for asynchronous indexing.`);
      onRefreshDocuments?.();
      await loadGovernance();
    } catch (err: any) {
      toast.error(err?.message || "File upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const res = await kbApi.reindex(kbId);
      toast.success(
        `Reindex queued for ${res?.enqueuedVersions ?? 0} document version(s).`,
      );
      await loadGovernance();
    } catch (err: any) {
      toast.error(err?.message || "Reindex failed");
    } finally {
      setReindexing(false);
    }
  };

  const handleLoadVersions = async (docId: string) => {
    setSelectedDocId(docId);
    if (!docId) {
      setVersions([]);
      return;
    }
    try {
      const v = await kbApi.listDocumentVersions(kbId, docId);
      setVersions(v);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load versions");
    }
  };

  const handleGrantMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberId.trim()) return;
    try {
      await kbApi.grantMember(kbId, newMemberId.trim(), newMemberRole);
      toast.success("Member access updated");
      setNewMemberId("");
      await loadGovernance();
    } catch (err: any) {
      toast.error(err?.message || "Failed to grant member access");
    }
  };

  const handleRevokeMember = async (userId: string) => {
    try {
      await kbApi.revokeMember(kbId, userId);
      toast.success("Member access revoked");
      await loadGovernance();
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke member");
    }
  };

  return (
    <div className="space-y-4 mt-4">
      {/* Indexing Health & File Upload */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="h-4 w-4 text-primary" />
            <span>Indexing Health &amp; Controls</span>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-medium cursor-pointer hover:bg-muted">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                <span>{uploading ? "Uploading..." : "Upload File"}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
              <Button
                size="sm"
                variant="outline"
                onClick={handleReindex}
                disabled={reindexing}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 mr-1 ${reindexing ? "animate-spin" : ""}`}
                />
                Reindex All
              </Button>
            </div>
          )}
        </div>

        {health?.reconciliation && (
          <div className="grid grid-cols-3 gap-2 text-xs bg-muted/40 p-2.5 rounded-md">
            <div>
              <span className="text-muted-foreground block">Generation</span>
              <span className="font-mono font-semibold">
                v{health.indexingGeneration}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">
                PG Chunks / Qdrant
              </span>
              <span className="font-mono font-semibold">
                {health.reconciliation.pgReadyChunkCount} /{" "}
                {health.reconciliation.qdrantPointCount}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">Sync Status</span>
              <span>{health.reconciliation.inSync ? "IN SYNC" : "DRIFT"}</span>
            </div>
          </div>
        )}
      </Card>

      {/* Document Versions */}
      {/* {documents.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4 text-primary" />
              <span>Document Versions</span>
            </div>
            <select
              className="text-xs border border-border rounded px-2 py-1 bg-background"
              value={selectedDocId}
              onChange={(e) => handleLoadVersions(e.target.value)}
            >
              <option value="">Select document...</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.status})
                </option>
              ))}
            </select>
          </div>
          {versions.length > 0 && (
            <div className="space-y-1.5 text-xs">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-2 rounded bg-muted/30 border border-border/50"
                >
                  <div>
                    <span className="font-mono font-semibold">v{v.versionNumber}</span>
                    <span className="ml-2 text-muted-foreground">{v.chunkCount} chunks</span>
                    {v.errorMessage && (
                      <span className="ml-2 text-destructive">{v.errorMessage}</span>
                    )}
                  </div>
                  <StatusBadge
                    status={v.status}
                    variant={v.status === 'READY' ? 'success' : v.status === 'FAILED' ? 'error' : 'info'}
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      )} */}

      {/* Knowledge Base Members */}
      {scope !== "PLATFORM" && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-primary" />
            <span>Members ({members.length})</span>
          </div>
          {canManage && (
            <form onSubmit={handleGrantMember} className="flex gap-2">
              <Input
                placeholder="Clerk User ID (e.g. user_...)"
                value={newMemberId}
                onChange={(e) => setNewMemberId(e.target.value)}
                className="text-xs h-8"
              />
              <select
                className="text-xs border border-border rounded px-2 bg-background"
                value={newMemberRole}
                onChange={(e) => setNewMemberRole(e.target.value as any)}
              >
                <option value="VIEWER">VIEWER</option>
                <option value="EDITOR">EDITOR</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <Button type="submit" size="sm" className="h-8 text-xs">
                Grant
              </Button>
            </form>
          )}
          <div className="space-y-1 text-xs">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between py-1 border-b border-border/40"
              >
                <span className="font-mono">{m.userId}</span>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.role} variant="info" />
                  {canManage && m.role !== "OWNER" && (
                    <button
                      type="button"
                      onClick={() => handleRevokeMember(m.userId)}
                      className="text-muted-foreground hover:text-destructive"
                      title="Revoke access"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
