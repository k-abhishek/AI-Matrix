import React, { useState, useEffect } from 'react';
import Card from '../ui/Card';
import StatusBadge from '../ui/StatusBadge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  useGuardrailsPolicies,
  useUpdateGuardrailsPolicy,
} from '../../hooks/useGuardrails';
import { useAgents } from '../../hooks/useAgents';
import { sanitizeInput } from '../../utils/sanitize';
import { formatDate } from '../../utils/helpers';
import { toast } from 'sonner';
import { Sliders, History, Loader2 } from 'lucide-react';
import type { GuardrailMode, GuardrailsConfig } from '../../types';

interface GuardrailPolicyFormProps {
  config?: GuardrailsConfig;
}

export const GuardrailPolicyForm: React.FC<GuardrailPolicyFormProps> = ({
  config,
}) => {
  const { data: agents } = useAgents();
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const { data: policies } = useGuardrailsPolicies(selectedAgentId || undefined);
  const updatePolicy = useUpdateGuardrailsPolicy();

  const [enabled, setEnabled] = useState<boolean>(true);
  const [mode, setMode] = useState<GuardrailMode>('HYBRID');
  const [blockThreshold, setBlockThreshold] = useState<string>('0.8');
  const [approvalThreshold, setApprovalThreshold] = useState<string>('0.5');
  const [approvalToolsText, setApprovalToolsText] = useState<string>('');

  useEffect(() => {
    if (!config) return;
    setEnabled(Boolean(config.enabled));
    setMode(config.mode || 'HYBRID');
  }, [config]);

  useEffect(() => {
    const latest = policies?.[0];
    if (latest) {
      if (typeof latest.policy?.enabled === 'boolean') {
        setEnabled(latest.policy.enabled);
      }
      if (latest.policy?.mode) {
        setMode(latest.policy.mode);
      }
      setBlockThreshold(String(latest.policy?.blockThreshold ?? 0.8));
      setApprovalThreshold(String(latest.policy?.approvalThreshold ?? 0.5));
      setApprovalToolsText((latest.approvalRequiredTools || []).join(', '));
    } else if (config?.policy && !selectedAgentId) {
      setBlockThreshold(String(config.policy.blockThreshold ?? 0.8));
      setApprovalThreshold(String(config.policy.approvalThreshold ?? 0.5));
    }
  }, [policies, config, selectedAgentId]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBlock = Number(blockThreshold);
    const parsedApproval = Number(approvalThreshold);

    if (Number.isNaN(parsedBlock) || parsedBlock < 0 || parsedBlock > 1) {
      toast.error('Block threshold must be between 0 and 1.');
      return;
    }
    if (Number.isNaN(parsedApproval) || parsedApproval < 0 || parsedApproval > 1) {
      toast.error('Approval threshold must be between 0 and 1.');
      return;
    }

    const sanitizedTools = approvalToolsText
      .split(',')
      .map((t) => sanitizeInput(t))
      .filter(Boolean);

    try {
      await updatePolicy.mutateAsync({
        agentId: selectedAgentId || null,
        policy: {
          enabled,
          mode,
          blockThreshold: parsedBlock,
          approvalThreshold: parsedApproval,
        },
        approvalRequiredTools: sanitizedTools,
      });
      toast.success('Guardrail policy saved');
    } catch (err) {
      toast.error(
        (err as Error)?.message || 'Failed to update guardrail policy'
      );
    }
  };

  return (
    <Card className="space-y-5">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">
            Workspace Mode & Policy
          </h2>
        </div>
        <StatusBadge
          status={enabled ? 'ENABLED' : 'DISABLED'}
          variant={enabled ? 'success' : 'warning'}
        />
      </div>

      <form onSubmit={handleSavePolicy} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="guardrail-scope"
              className="text-xs font-medium text-foreground"
            >
              Policy Scope
            </label>
            <select
              id="guardrail-scope"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="">Workspace Default</option>
              {(agents || []).map((agent) => (
                <option key={agent.id} value={agent.id}>
                  Agent: {agent.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="guardrail-mode"
              className="text-xs font-medium text-foreground"
            >
              Detection Mode
            </label>
            <select
              id="guardrail-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as GuardrailMode)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="HYBRID">HYBRID (Local + Azure + Semantic)</option>
              <option value="LOCAL_ONLY">LOCAL_ONLY</option>
            </select>
          </div>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Enable Guardrails
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="block-threshold"
              className="text-xs font-medium text-foreground"
            >
              Block Threshold (0 - 1)
            </label>
            <Input
              id="block-threshold"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={blockThreshold}
              onChange={(e) => setBlockThreshold(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="approval-threshold"
              className="text-xs font-medium text-foreground"
            >
              Approval Threshold (0 - 1)
            </label>
            <Input
              id="approval-threshold"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={approvalThreshold}
              onChange={(e) => setApprovalThreshold(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="approval-tools"
              className="text-xs font-medium text-foreground"
            >
              Approval-Required Tools (comma-separated)
            </label>
            <Input
              id="approval-tools"
              value={approvalToolsText}
              onChange={(e) => setApprovalToolsText(e.target.value)}
              placeholder="e.g., send_email, delete_record"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <History className="h-3.5 w-3.5" />
            <span>
              {policies && policies.length > 0
                ? `Latest version: v${policies[0].version} (${formatDate(policies[0].createdAt)})`
                : 'No custom policy versions yet'}
            </span>
          </div>
          <Button type="submit" disabled={updatePolicy.isPending}>
            {updatePolicy.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Policy'
            )}
          </Button>
        </div>
      </form>
    </Card>
  );
};
