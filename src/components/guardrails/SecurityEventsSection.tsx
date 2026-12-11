import React, { useState, useMemo, memo } from 'react';
import Card from '../ui/Card';
import StatusBadge from '../ui/StatusBadge';
import LoadingSpinner from '../ui/LoadingSpinner';
import { Button } from '../ui/button';
import { useGuardrailsEvents } from '../../hooks/useGuardrails';
import { formatDate } from '../../utils/helpers';
import {
  Activity,
  ShieldAlert,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { SecurityEvent } from '../../types';

const EVENTS_PAGE_SIZE = 10;

const SecurityEventRow = memo<{ evt: SecurityEvent }>(({ evt }) => (
  <div className="py-3 space-y-1 text-xs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {evt.blocked ? (
          <ShieldAlert className="h-3.5 w-3.5 text-destructive" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        )}
        <span className="font-semibold text-foreground">
          {evt.eventType || evt.action || 'Security Scan'}
        </span>
        <StatusBadge
          status={evt.riskLevel}
          variant={
            evt.riskLevel === 'HIGH' || evt.riskLevel === 'CRITICAL'
              ? 'error'
              : evt.riskLevel === 'MEDIUM'
                ? 'warning'
                : 'info'
          }
        />
        {evt.provider && (
          <span className="font-mono text-[11px] text-muted-foreground">
            {evt.provider}
          </span>
        )}
      </div>
      <span className="text-[11px] text-muted-foreground">
        {formatDate(evt.createdAt)}
      </span>
    </div>
    {evt.reason && <p className="text-muted-foreground">{evt.reason}</p>}
    {evt.redactedPayload && (
      <pre className="mt-1 rounded bg-muted/50 p-2 text-[11px] font-mono overflow-x-auto">
        {evt.redactedPayload}
      </pre>
    )}
  </div>
));
SecurityEventRow.displayName = 'SecurityEventRow';

export const SecurityEventsSection: React.FC = memo(() => {
  const { data: events, isLoading } = useGuardrailsEvents(50);
  const [page, setPage] = useState(1);

  const totalEvents = events?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalEvents / EVENTS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * EVENTS_PAGE_SIZE;

  const paginatedEvents = useMemo(
    () => (events ?? []).slice(startIndex, startIndex + EVENTS_PAGE_SIZE),
    [events, startIndex]
  );

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-foreground">
            Recent Security Events ({totalEvents})
          </h2>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <LoadingSpinner />
        </div>
      ) : totalEvents > 0 ? (
        <div className="space-y-3">
          <div className="divide-y divide-border">
            {paginatedEvents.map((evt) => (
              <SecurityEventRow key={evt.id} evt={evt} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border text-xs text-muted-foreground">
              <span>
                Showing {startIndex + 1}-
                {Math.min(startIndex + EVENTS_PAGE_SIZE, totalEvents)} of{' '}
                {totalEvents}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage <= 1}
                  aria-label="Previous security events page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <span className="font-mono text-[11px] px-1">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  disabled={currentPage >= totalPages}
                  aria-label="Next security events page"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-4 text-center">
          No security events recorded yet.
        </p>
      )}
    </Card>
  );
});

SecurityEventsSection.displayName = 'SecurityEventsSection';
