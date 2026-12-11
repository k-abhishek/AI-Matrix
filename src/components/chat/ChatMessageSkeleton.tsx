import React from 'react';
import Skeleton from '../ui/Skeleton';

export const ChatMessageSkeleton: React.FC = () => (
  <div
    className="space-y-6 py-4 w-full"
    aria-busy="true"
    aria-label="Loading conversation"
  >
    <div className="ml-auto w-fit max-w-lg space-y-2 p-4 rounded-2xl bg-primary/10">
      <Skeleton className="h-4 w-40 rounded bg-primary/20" />
      <Skeleton className="h-3.5 w-24 rounded bg-primary/15" />
    </div>
    <div className="mr-auto w-full max-w-2xl space-y-3 p-4 rounded-2xl bg-muted border border-border/40">
      <Skeleton className="h-4 w-3/4 rounded bg-muted-foreground/20" />
      <Skeleton className="h-4 w-5/6 rounded bg-muted-foreground/20" />
      <Skeleton className="h-4 w-1/2 rounded bg-muted-foreground/20" />
    </div>
  </div>
);

export default ChatMessageSkeleton;
