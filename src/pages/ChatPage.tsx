import React, { useCallback, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ChatMessageList,
  ChatPromptBar,
  MessageCheckpointStepper,
} from '../components/chat';
import { useChatStore } from '../store';
import { useChatScroll } from '../hooks/useChatScroll';
import { useChatStream } from '../hooks/useChatStream';

const ChatPage: React.FC = () => {
  const { chatId } = useParams<{ chatId: string }>();
  const { chatList, messages, currentChatId } = useChatStore();

  const [prompt, setPrompt] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  const activeThread = chatList.find((c) => c.chatId === (chatId || currentChatId));
  const pinnedAgentId = activeThread?.agentId ?? selectedAgentId;

  const scrollCallbacksRef = useRef({
    notifyQuerySubmitted: () => {},
    resetTopAnchor: () => {},
  });

  const handleQuerySubmitted = useCallback(() => {
    scrollCallbacksRef.current.notifyQuerySubmitted();
  }, []);

  const handleResetTopAnchor = useCallback(() => {
    scrollCallbacksRef.current.resetTopAnchor();
  }, []);

  const handleClearPrompt = useCallback(() => {
    setPrompt('');
  }, []);

  const {
    isLoading,
    isResolvingApproval,
    isFetchingThread,
    error,
    handleSend,
    handleStop,
    handleResolveApproval,
  } = useChatStream({
    chatId,
    selectedAgentId,
    pinnedAgentId,
    onQuerySubmitted: handleQuerySubmitted,
    onResetTopAnchor: handleResetTopAnchor,
    onClearPrompt: handleClearPrompt,
  });

  const {
    userCheckpoints,
    activeCheckpointId,
    highlightedCheckpointId,
    isTopAnchored,
    userMessageRefs,
    streamEndRef,
    messagesEndRef,
    handleSelectCheckpoint,
    notifyQuerySubmitted,
    resetTopAnchor,
  } = useChatScroll({
    chatId,
    messages,
    isLoading,
    isFetchingThread,
  });

  scrollCallbacksRef.current = { notifyQuerySubmitted, resetTopAnchor };

  return (
    <div className="flex-1 flex flex-col w-full min-h-[calc(100vh-7rem)]">
      <ChatMessageList
        chatId={chatId}
        messages={messages}
        isLoading={isLoading}
        isFetchingThread={isFetchingThread}
        isResolvingApproval={isResolvingApproval}
        error={error}
        highlightedCheckpointId={highlightedCheckpointId}
        isTopAnchored={isTopAnchored}
        userMessageRefs={userMessageRefs}
        streamEndRef={streamEndRef}
        messagesEndRef={messagesEndRef}
        onResolveApproval={handleResolveApproval}
      />

      <MessageCheckpointStepper
        checkpoints={userCheckpoints}
        activeId={activeCheckpointId}
        onSelect={handleSelectCheckpoint}
      />

      <ChatPromptBar
        value={prompt}
        onChange={setPrompt}
        onSubmit={handleSend}
        onStop={handleStop}
        busy={isLoading}
        selectedAgentId={pinnedAgentId}
        agentLocked={Boolean(chatId)}
        onAgentChange={setSelectedAgentId}
        disabled={isLoading || isFetchingThread}
      />
    </div>
  );
};

export default ChatPage;
