import React, { memo } from 'react';
import Card from '../ui/Card';
import type { GuardrailsStats } from '../../types';

interface GuardrailsStatsGridProps {
  stats?: GuardrailsStats;
}

export const GuardrailsStatsGrid: React.FC<GuardrailsStatsGridProps> = memo(
  ({ stats }) => {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            Total Scans
          </span>
          <p className="text-2xl font-bold font-mono text-foreground">
            {stats?.totalScans ?? 0}
          </p>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            Security Events
          </span>
          <p className="text-2xl font-bold font-mono text-foreground">
            {stats?.totalEvents ?? 0}
          </p>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            Blocked Requests
          </span>
          <p className="text-2xl font-bold font-mono text-destructive">
            {stats?.blockedCount ?? 0}
          </p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            By Risk Level
          </span>
          <div className="flex flex-wrap gap-1.5">
            {stats?.byRiskLevel && Object.keys(stats.byRiskLevel).length > 0 ? (
              Object.entries(stats.byRiskLevel).map(([level, count]) => (
                <span
                  key={level}
                  className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-[11px] font-mono"
                >
                  {level}: <strong>{count}</strong>
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">
                No events recorded
              </span>
            )}
          </div>
        </Card>
      </div>
    );
  }
);

GuardrailsStatsGrid.displayName = 'GuardrailsStatsGrid';
