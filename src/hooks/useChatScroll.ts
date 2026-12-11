import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MessageCheckpoint } from '../components/chat';
import type { ChatMessage } from '../types';

export interface UseChatScrollOptions {
  chatId?: string;
  messages: ChatMessage[];
  isLoading: boolean;
  isFetchingThread: boolean;
}

export function useChatScroll({
  chatId,
  messages,
  isLoading,
  isFetchingThread,
}: UseChatScrollOptions) {
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const [highlightedCheckpointId, setHighlightedCheckpointId] = useState<string | null>(null);
  const [isTopAnchored, setIsTopAnchored] = useState(false);

  const pendingScrollToTopRef = useRef<boolean>(false);
  const hasInitialThreadScrolledRef = useRef<string | null>(null);
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const streamEndRef = useRef<HTMLDivElement | null>(null);
  const userScrolledUpRef = useRef<boolean>(false);
  const userMessageRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const userCheckpoints = useMemo<MessageCheckpoint[]>(() => {
    return messages
      .map((msg, index) => ({
        msg,
        id: msg._id || `user-msg-${index}`,
      }))
      .filter(({ msg }) => msg.role === 'user')
      .map(({ msg, id }) => ({
        id,
        preview: msg.content,
      }));
  }, [messages]);

  const latestUserCheckpointIdRef = useRef<string | null>(null);
  latestUserCheckpointIdRef.current =
    userCheckpoints[userCheckpoints.length - 1]?.id ?? null;

  const triggerHighlight = useCallback((id: string) => {
    setHighlightedCheckpointId(id);
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedCheckpointId((curr) => (curr === id ? null : curr));
    }, 900);
  }, []);

  const notifyQuerySubmitted = useCallback(() => {
    pendingScrollToTopRef.current = true;
    userScrolledUpRef.current = false;
  }, []);

  const resetTopAnchor = useCallback(() => {
    setIsTopAnchored(false);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (userCheckpoints.length === 0) {
      setActiveCheckpointId(null);
      return;
    }
    setActiveCheckpointId(userCheckpoints[userCheckpoints.length - 1]?.id ?? null);
  }, [userCheckpoints]);

  useEffect(() => {
    if (
      userCheckpoints.length <= 3 ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-checkpoint-id');
          if (id) setActiveCheckpointId(id);
        }
      },
      { threshold: 0.25, rootMargin: '-5% 0px -60% 0px' },
    );

    userMessageRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [userCheckpoints]);

  const handleSelectCheckpoint = useCallback(
    (id: string) => {
      setIsTopAnchored(true);
      setActiveCheckpointId(id);
      triggerHighlight(id);
      requestAnimationFrame(() => {
        const el = userMessageRefs.current.get(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    },
    [triggerHighlight],
  );

  // Scroll newly submitted user message straight to the top below the header;
  // on initial thread open, scroll smoothly to the latest message once.
  useEffect(() => {
    if (isFetchingThread || messages.length === 0) return;

    if (pendingScrollToTopRef.current) {
      const latestId = latestUserCheckpointIdRef.current;
      if (!latestId) return;

      pendingScrollToTopRef.current = false;
      hasInitialThreadScrolledRef.current = chatId || '__new__';
      setIsTopAnchored(true);
      setActiveCheckpointId(latestId);
      triggerHighlight(latestId);

      const frameId = requestAnimationFrame(() => {
        const el = userMessageRefs.current.get(latestId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      return () => cancelAnimationFrame(frameId);
    }

    const threadKey = chatId || '__new__';
    if (chatId && hasInitialThreadScrolledRef.current !== threadKey) {
      hasInitialThreadScrolledRef.current = threadKey;
      const frameId = requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
      return () => cancelAnimationFrame(frameId);
    }
  }, [messages.length, isFetchingThread, chatId, triggerHighlight]);

  // Pause streaming auto-scroll if the user manually scrolls up
  useEffect(() => {
    if (!isLoading) {
      userScrolledUpRef.current = false;
      setIsTopAnchored(false);
      return;
    }

    const scrollContainer = streamEndRef.current?.closest('main');
    if (!scrollContainer) return;

    let lastScrollTop = scrollContainer.scrollTop;
    const handleScroll = () => {
      const currentTop = scrollContainer.scrollTop;
      if (currentTop < lastScrollTop - 8) {
        userScrolledUpRef.current = true;
      }
      lastScrollTop = currentTop;
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll);
    };
  }, [isLoading]);

  // Auto-scroll during streaming only once the streamed content extends past the visible viewport
  useEffect(() => {
    if (
      !isLoading ||
      isFetchingThread ||
      pendingScrollToTopRef.current ||
      userScrolledUpRef.current
    ) {
      return;
    }

    const frameId = requestAnimationFrame(() => {
      const el = streamEndRef.current;
      if (!el) return;

      const scrollContainer = el.closest('main');
      const containerBottom = scrollContainer
        ? scrollContainer.getBoundingClientRect().bottom
        : window.innerHeight;
      const visibleBottom = containerBottom - 120;

      if (el.getBoundingClientRect().bottom > visibleBottom) {
        el.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [isLoading, isFetchingThread, messages]);

  return {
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
  };
}
