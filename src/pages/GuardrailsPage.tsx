import React, { useEffect } from 'react';
import PageHeader from '../components/ui/PageHeader';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ErrorMessage from '../components/ui/ErrorMessage';
import { GuardrailsStatsGrid } from '../components/guardrails/GuardrailsStatsGrid';
import { GuardrailPolicyForm } from '../components/guardrails/GuardrailPolicyForm';
import { GuardrailProvidersSection } from '../components/guardrails/GuardrailProvidersSection';
import { PendingApprovalsSection } from '../components/guardrails/PendingApprovalsSection';
import { SecurityEventsSection } from '../components/guardrails/SecurityEventsSection';
import {
  useGuardrailsConfig,
  useGuardrailsStats,
} from '../hooks/useGuardrails';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { useLingui } from '@lingui/react/macro';

export const GuardrailsPage: React.FC = () => {
  const { t } = useLingui();
  const {
    data: config,
    isLoading: isConfigLoading,
    error: configError,
  } = useGuardrailsConfig();
  const { data: stats } = useGuardrailsStats();

  useEffect(() => {
    if (configError) {
      toast.error(
        (configError as Error)?.message ||
          'Failed to load guardrails configuration'
      );
    }
  }, [configError]);

  if (isConfigLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (configError) {
    return (
      <div className="flex-1 p-6 md:p-8 max-w-6xl mx-auto w-full">
        <ErrorMessage
          message={
            (configError as Error)?.message ||
            'Failed to load guardrails configuration'
          }
        />
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 max-w-6xl mx-auto w-full">
      <PageHeader
        icon={ShieldCheck}
        eyebrow={t({
          id: 'guardrails.eyebrow',
          message: 'Organization Admin Security',
        })}
        title={t({ id: 'guardrails.title', message: 'Guardrails & Security' })}
        description={t({
          id: 'guardrails.description',
          message:
            'Configure workspace guardrail modes, detection providers, agent-level policies, pending tool approvals, and monitor security events.',
        })}
      />

      <GuardrailsStatsGrid stats={stats} />

      <GuardrailPolicyForm config={config} />

      <GuardrailProvidersSection config={config} />

      <PendingApprovalsSection />

      <SecurityEventsSection />
    </div>
  );
};

export default GuardrailsPage;
