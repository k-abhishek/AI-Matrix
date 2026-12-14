import React from 'react';
import { Brain, Settings, Shield } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import { Button } from '../components/ui/button';
import { MemorySettingsSection } from '../components/settings/memory/MemorySettingsSection';
import { useAuthContext } from '../context/AuthContext';

export const UserSettingsPage: React.FC = () => {
  const { openUserProfile } = useAuthContext();

  return (
    <div className="flex-1 p-6 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
      <PageHeader
        icon={Settings}
        eyebrow="User Settings"
        title="My AI Memory"
        description="Import memories from other AI assistants, review and approve extracted facts before saving, and manage your personal AI persona and privacy controls."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openUserProfile()}
            className="gap-1.5"
          >
            <Shield className="h-3.5 w-3.5" />
            Account & Security
          </Button>
        }
      />

      <section aria-label="My AI Memory settings">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Brain className="h-4 w-4 text-primary" />
          <span>Memory & Persona Controls</span>
        </div>
        <MemorySettingsSection />
      </section>
    </div>
  );
};

export default UserSettingsPage;
