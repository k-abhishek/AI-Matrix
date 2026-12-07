import React from "react";
import { cn } from "../../utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../ui/tooltip";

export interface MessageCheckpoint {
  id: string;
  preview: string;
}

export interface MessageCheckpointStepperProps {
  checkpoints: MessageCheckpoint[];
  activeId?: string | null;
  onSelect: (id: string) => void;
  className?: string;
}

export const MessageCheckpointStepper: React.FC<
  MessageCheckpointStepperProps
> = ({ checkpoints, activeId, onSelect, className }) => {
  if (checkpoints.length <= 3) return null;

  return (
    <TooltipProvider delayDuration={150}>
      <nav
        aria-label="User message checkpoints"
        className={cn(
          "hidden md:flex fixed right-[4rem] top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1 py-2 px-1.5 rounded-full",
          className,
        )}
      >
        {checkpoints.map((cp, index) => {
          const isActive = cp.id === activeId;
          const label = cp.preview.trim() || `Message ${index + 1}`;
          return (
            <Tooltip key={cp.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onSelect(cp.id)}
                  aria-label={`Jump to message ${index + 1}: ${label}`}
                  aria-current={isActive ? "step" : undefined}
                  className="group relative flex h-4 w-4 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "block h-2 w-2 rounded-full transition-all duration-150 ease-out group-hover:scale-150",
                      isActive
                        ? "bg-foreground/90 scale-110 group-hover:bg-foreground"
                        : "bg-muted-foreground/35 group-hover:bg-muted-foreground/75",
                    )}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent
                side="left"
                sideOffset={8}
                className="max-w-[220px] truncate text-xs"
              >
                {label}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </TooltipProvider>
  );
};

export default MessageCheckpointStepper;
