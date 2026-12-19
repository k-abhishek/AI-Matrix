import React, { useState } from 'react';
import { Brain, Upload } from 'lucide-react';
import { Trans, useLingui } from '@lingui/react/macro';
import { MemoryImportPanel } from './MemoryImportPanel';
import { ImportJobsPanel } from './ImportJobsPanel';
import { PersonaPrivacyPanel } from './PersonaPrivacyPanel';
import { useUserStore } from '../../../store/userStore';
import { cn } from '../../../utils/cn';

export const MemorySettingsSection: React.FC = () => {
  const { t } = useLingui();
  const activeTab = useUserStore((state) => state.settings.memoryTab);
  const setActiveTab = useUserStore((state) => state.setMemoryTab);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {/* Sub-navigation tabs */}
      <div
        role="tablist"
        aria-label={t({
          id: 'settings.memory.subtabsAriaLabel',
          message: 'My AI Memory sections',
        })}
        className="inline-flex rounded-xl border border-border bg-muted/40 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'imports'}
          onClick={() => setActiveTab('imports')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            activeTab === 'imports'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Upload className="h-3.5 w-3.5" />
          <Trans id="settings.memory.importTab">Import Memories</Trans>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'persona'}
          onClick={() => setActiveTab('persona')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            activeTab === 'persona'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Brain className="h-3.5 w-3.5" />
          <Trans id="settings.memory.personaTab">My AI Persona & Privacy</Trans>
        </button>
      </div>

      {activeTab === 'imports' ? (
        <div className="space-y-6">
          <MemoryImportPanel
            onImportCreated={(job) => {
              if (job.importJobId) {
                setSelectedJobId(job.importJobId);
              }
            }}
          />

          <ImportJobsPanel
            selectedJobId={selectedJobId}
            onSelectJob={setSelectedJobId}
          />
        </div>
      ) : (
        <PersonaPrivacyPanel />
      )}
    </div>
  );
};

export default MemorySettingsSection;
