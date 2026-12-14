import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Home,
  ArrowLeft,
  MessageSquare,
  Bot,
  BookOpen,
  Settings,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '../components/ui/button';

const QUICK_LINKS = [
  {
    to: '/chat',
    label: 'Chat',
    description: 'Start or resume a conversation',
    icon: MessageSquare,
  },
  {
    to: '/agents',
    label: 'Agents',
    description: 'Manage and run your AI agents',
    icon: Bot,
  },
  {
    to: '/knowledge-base',
    label: 'Knowledge Base',
    description: 'Browse indexed documents and sources',
    icon: BookOpen,
  },
  {
    to: '/settings',
    label: 'Settings',
    description: 'Memory imports, persona, and privacy',
    icon: Settings,
  },
] as const;

const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-xl space-y-8">
        {/* Typographic status anchor + direct recovery message */}
        <div className="space-y-3">
          <p
            aria-hidden="true"
            className="text-6xl sm:text-7xl font-bold tracking-tight tabular-nums text-muted-foreground/30 select-none leading-none"
          >
            404
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            This route doesn&apos;t exist
          </h1>
          <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
            The address may be mistyped or the page has moved. Return to your previous view or jump straight to a workspace section.
          </p>
        </div>

        {/* Primary recovery actions */}
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild>
            <Link to="/">
              <Home className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>

          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
            Go back
          </Button>
        </div>

        {/* Quick workspace destinations */}
        <div className="border-t border-border pt-6 space-y-3">
          <h2 className="text-xs font-medium text-muted-foreground">
            Workspace destinations
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {QUICK_LINKS.map(({ to, label, description, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className="group flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:bg-accent/60 hover:border-primary/30 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">
                      {label}
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-1">
                      {description}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground mt-0.5" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;

