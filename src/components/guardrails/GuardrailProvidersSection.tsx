import React, { useState, useEffect } from 'react';
import Card from '../ui/Card';
import StatusBadge from '../ui/StatusBadge';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { useUpdateProviderConfig } from '../../hooks/useGuardrails';
import { sanitizeInput } from '../../utils/sanitize';
import { toast } from 'sonner';
import { KeyRound, Lock, type LucideIcon } from 'lucide-react';
import type { GuardrailProviderKey, GuardrailsConfig } from '../../types';

interface ProviderCardProps {
  title: string;
  icon: LucideIcon;
  configured: boolean;
  unconfiguredLabel: string;
  enableLabel: string;
  endpointPlaceholder: string;
  saveLabel: string;
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  endpoint: string;
  onEndpointChange: (value: string) => void;
  apiKey: string;
  onApiKeyChange: (value: string) => void;
  timeoutMs: string;
  onTimeoutMsChange: (value: string) => void;
  onSave: () => void;
  isSaving: boolean;
}

const ProviderConfigCard: React.FC<ProviderCardProps> = ({
  title,
  icon: Icon,
  configured,
  unconfiguredLabel,
  enableLabel,
  endpointPlaceholder,
  saveLabel,
  enabled,
  onEnabledChange,
  endpoint,
  onEndpointChange,
  apiKey,
  onApiKeyChange,
  timeoutMs,
  onTimeoutMsChange,
  onSave,
  isSaving,
}) => (
  <Card className="space-y-4">
    <div className="flex items-center justify-between border-b border-border pb-3">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      <StatusBadge
        status={configured ? 'Configured' : unconfiguredLabel}
        variant={configured ? 'success' : 'info'}
      />
    </div>

    <div className="space-y-3">
      <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onEnabledChange(e.target.checked)}
          className="h-4 w-4 rounded border-input accent-primary"
        />
        {enableLabel}
      </label>

      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">
          Endpoint URL
        </label>
        <Input
          value={endpoint}
          onChange={(e) => onEndpointChange(e.target.value)}
          placeholder={endpointPlaceholder}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">
            API Key (write-only)
          </label>
          <Input
            type="password"
            value={apiKey}
            onChange={(e) => onApiKeyChange(e.target.value)}
            placeholder={
              configured ? '•••••••• (leave blank to keep)' : 'Enter API key'
            }
            autoComplete="new-password"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">
            Timeout (ms)
          </label>
          <Input
            type="number"
            min={500}
            max={60000}
            value={timeoutMs}
            onChange={(e) => onTimeoutMsChange(e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end pt-1">
        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={isSaving}
        >
          {saveLabel}
        </Button>
      </div>
    </div>
  </Card>
);

interface GuardrailProvidersSectionProps {
  config?: GuardrailsConfig;
}

export const GuardrailProvidersSection: React.FC<
  GuardrailProvidersSectionProps
> = ({ config }) => {
  const updateProvider = useUpdateProviderConfig();

  const [azureEnabled, setAzureEnabled] = useState<boolean>(false);
  const [azureEndpoint, setAzureEndpoint] = useState<string>('');
  const [azureTimeoutMs, setAzureTimeoutMs] = useState<string>('5000');
  const [azureApiKey, setAzureApiKey] = useState<string>('');

  const [semanticEnabled, setSemanticEnabled] = useState<boolean>(false);
  const [semanticEndpoint, setSemanticEndpoint] = useState<string>('');
  const [semanticTimeoutMs, setSemanticTimeoutMs] = useState<string>('5000');
  const [semanticApiKey, setSemanticApiKey] = useState<string>('');

  useEffect(() => {
    if (!config) return;

    const azureProvider = config.providers?.find(
      (p) => p.providerKey === 'azure-prompt-shields'
    );
    setAzureEnabled(azureProvider?.enabled ?? Boolean(config.azureEndpoint));
    setAzureEndpoint(azureProvider?.endpoint ?? config.azureEndpoint ?? '');
    setAzureTimeoutMs(
      String(azureProvider?.timeoutMs ?? config.timeoutMs ?? 5000)
    );

    const semanticProvider = config.providers?.find(
      (p) => p.providerKey === 'semantic-classifier'
    );
    setSemanticEnabled(semanticProvider?.enabled ?? false);
    setSemanticEndpoint(semanticProvider?.endpoint ?? '');
    setSemanticTimeoutMs(
      String(semanticProvider?.timeoutMs ?? config.timeoutMs ?? 5000)
    );
  }, [config]);

  const handleSaveProvider = async (providerKey: GuardrailProviderKey) => {
    const isAzure = providerKey === 'azure-prompt-shields';
    const rawEndpoint = isAzure ? azureEndpoint : semanticEndpoint;
    const rawTimeout = isAzure ? azureTimeoutMs : semanticTimeoutMs;
    const rawApiKey = isAzure ? azureApiKey : semanticApiKey;
    const isEnabled = isAzure ? azureEnabled : semanticEnabled;

    const sanitizedEndpoint = sanitizeInput(rawEndpoint);
    const timeoutMs = Number(rawTimeout) || 5000;

    if (sanitizedEndpoint) {
      try {
        new URL(sanitizedEndpoint);
      } catch {
        toast.error('Please enter a valid provider endpoint URL.');
        return;
      }
    }

    const payload: {
      enabled: boolean;
      endpoint?: string;
      apiKey?: string;
      timeoutMs: number;
    } = {
      enabled: isEnabled,
      timeoutMs,
    };

    if (sanitizedEndpoint) {
      payload.endpoint = sanitizedEndpoint;
    }
    const trimmedKey = rawApiKey.trim();
    if (trimmedKey) {
      payload.apiKey = trimmedKey;
    }

    try {
      await updateProvider.mutateAsync({ providerKey, payload });
      toast.success(`Updated ${providerKey} settings`);
      if (isAzure) setAzureApiKey('');
      else setSemanticApiKey('');
    } catch (err) {
      toast.error((err as Error)?.message || `Failed to update ${providerKey}`);
    }
  };

  const azureConfigured = Boolean(
    config?.hasAzureApiKey ||
      config?.providers?.find((p) => p.providerKey === 'azure-prompt-shields')
        ?.hasApiKey
  );
  const semanticConfigured = Boolean(
    config?.providers?.find((p) => p.providerKey === 'semantic-classifier')
      ?.hasApiKey
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <ProviderConfigCard
        title="Azure Prompt Shields"
        icon={KeyRound}
        configured={azureConfigured}
        unconfiguredLabel="Not Configured"
        enableLabel="Enable Azure Prompt Shields"
        endpointPlaceholder="https://your-resource.cognitiveservices.azure.com"
        saveLabel="Save Azure Provider"
        enabled={azureEnabled}
        onEnabledChange={setAzureEnabled}
        endpoint={azureEndpoint}
        onEndpointChange={setAzureEndpoint}
        apiKey={azureApiKey}
        onApiKeyChange={setAzureApiKey}
        timeoutMs={azureTimeoutMs}
        onTimeoutMsChange={setAzureTimeoutMs}
        onSave={() => handleSaveProvider('azure-prompt-shields')}
        isSaving={updateProvider.isPending}
      />

      <ProviderConfigCard
        title="Semantic Classifier"
        icon={Lock}
        configured={semanticConfigured}
        unconfiguredLabel="Optional"
        enableLabel="Enable Semantic Classifier"
        endpointPlaceholder="https://classifier.example.com/v1/scan"
        saveLabel="Save Semantic Provider"
        enabled={semanticEnabled}
        onEnabledChange={setSemanticEnabled}
        endpoint={semanticEndpoint}
        onEndpointChange={setSemanticEndpoint}
        apiKey={semanticApiKey}
        onApiKeyChange={setSemanticApiKey}
        timeoutMs={semanticTimeoutMs}
        onTimeoutMsChange={setSemanticTimeoutMs}
        onSave={() => handleSaveProvider('semantic-classifier')}
        isSaving={updateProvider.isPending}
      />
    </div>
  );
};
