import React from 'react';
import { motion } from 'motion/react';
import PromptInput from '../PromptInput';

export interface ChatPromptBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop?: () => void;
  busy?: boolean;
  selectedAgentId: string | null;
  agentLocked: boolean;
  onAgentChange: (agentId: string | null) => void;
  disabled: boolean;
}

export const ChatPromptBar: React.FC<ChatPromptBarProps> = ({
  value,
  onChange,
  onSubmit,
  onStop,
  busy = false,
  selectedAgentId,
  agentLocked,
  onAgentChange,
  disabled,
}) => {
  return (
    <div className="sticky bottom-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 px-4 sm:px-6 md:px-8 pt-4 pb-4 sm:pb-6 mt-auto w-full z-10">
      <motion.div
        layoutId="shared-prompt-input"
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="w-full max-w-4xl mx-auto"
      >
        <PromptInput
          value={value}
          onChange={onChange}
          onSubmit={onSubmit}
          onStop={onStop}
          busy={busy}
          selectedAgentId={selectedAgentId}
          agentLocked={agentLocked}
          onAgentChange={onAgentChange}
          disabled={disabled}
          className="border border-input/60 bg-background shadow-sm"
        />
      </motion.div>
    </div>
  );
};

export default ChatPromptBar;
