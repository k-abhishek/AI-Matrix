import React from "react";
import { motion } from "motion/react";
import { AssistantMessage } from "./AssistantMessage";
import { UserMessage } from "./UserMessage";
import { ChatMessageSkeleton } from "./ChatMessageSkeleton";
import type { ApprovalAction, ChatMessage } from "../../types";

export interface ChatMessageListProps {
  chatId?: string;
  messages: ChatMessage[];
  isLoading: boolean;
  isFetchingThread: boolean;
  isResolvingApproval: boolean;
  error: string | null;
  highlightedCheckpointId: string | null;
  isTopAnchored: boolean;
  userMessageRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  streamEndRef: React.RefObject<HTMLDivElement | null>;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onResolveApproval: (
    approvalId: string,
    actionOrApproved: ApprovalAction | boolean,
    editedParameters?: Record<string, unknown>,
  ) => void;
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  chatId,
  messages,
  isLoading,
  isFetchingThread,
  isResolvingApproval,
  error,
  highlightedCheckpointId,
  isTopAnchored,
  userMessageRefs,
  streamEndRef,
  messagesEndRef,
  onResolveApproval,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="flex-1 w-full px-4 sm:px-6 md:px-8 pt-4 sm:pt-6 md:pt-8 pb-4"
    >
      <div className="w-full max-w-6xl mx-auto space-y-4">
        {isFetchingThread ? (
          <ChatMessageSkeleton />
        ) : (
          <>
            {messages.map((msg, index) => {
              if (msg.role === "assistant") {
                return (
                  <AssistantMessage
                    key={msg._id || index}
                    message={msg}
                    isStreaming={isLoading && index === messages.length - 1}
                    onResolveApproval={onResolveApproval}
                    isResolvingApproval={isResolvingApproval}
                  />
                );
              }

              const msgKey = msg._id || `user-msg-${index}`;
              const isHighlighted = highlightedCheckpointId === msgKey;
              return (
                <motion.div
                  key={msgKey}
                  data-checkpoint-id={msg.role === "user" ? msgKey : undefined}
                  animate={
                    isHighlighted ? { scale: [1, 1.012, 1] } : { scale: 1 }
                  }
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className={`scroll-mt-4 sm:scroll-mt-6 rounded-2xl transition-shadow duration-500 ${
                    isHighlighted ? "" : ""
                  }`}
                  ref={(el) => {
                    if (msg.role !== "user") return;
                    if (el) {
                      userMessageRefs.current.set(msgKey, el);
                    } else {
                      userMessageRefs.current.delete(msgKey);
                    }
                  }}
                >
                  <UserMessage message={msg} />
                </motion.div>
              );
            })}

            {isLoading &&
              messages[messages.length - 1]?.role !== "assistant" && (
                <div className="bg-muted text-foreground mr-auto w-fit max-w-3xl rounded-2xl p-4 text-sm shadow-sm">
                  <div className="flex items-center space-x-2 text-muted-foreground py-1">
                    <div className="h-2 w-2 rounded-full bg-current animate-bounce [animation-delay:-0.3s]" />
                    <div className="h-2 w-2 rounded-full bg-current animate-bounce [animation-delay:-0.15s]" />
                    <div className="h-2 w-2 rounded-full bg-current animate-bounce" />
                  </div>
                </div>
              )}

            {error && (
              <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl">
                {error}
              </div>
            )}

            {messages.length === 0 && !isLoading && !error && (
              <div className="text-muted-foreground text-center py-12">
                {chatId
                  ? "No messages found for this thread."
                  : "Start a new conversation by sending a prompt below."}
              </div>
            )}
          </>
        )}

        <div ref={streamEndRef} className="scroll-mb-28" />
        {isTopAnchored && isLoading && (
          <div className="min-h-[55vh]" aria-hidden="true" />
        )}
        <div ref={messagesEndRef} />
      </div>
    </motion.div>
  );
};

export default ChatMessageList;
