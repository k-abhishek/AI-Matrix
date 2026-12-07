import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AssistantMessage, getIndexedCitations } from '../components/chat/AssistantMessage';
import { MarkdownRenderer, injectInlineCitations } from '../components/chat/MarkdownRenderer';
import type { IChatCitation } from '../types';

describe('Inline citation pills & deferred replacement', () => {
  const sampleCitations: IChatCitation[] = [
    { index: 2, url: 'https://example.com/b', title: 'Second Source' },
    { index: 1, url: 'https://prsindia.org/bill', title: 'PRS Legislative Research' },
  ];

  it('sorts citations by index and falls back to 1-based position', () => {
    const sorted = getIndexedCitations(sampleCitations);
    expect(sorted.map((c) => c.index)).toEqual([1, 2]);
    expect(sorted[0].title).toBe('PRS Legislative Research');

    const fallback = getIndexedCitations([
      { url: 'https://example.com/1', title: 'One' },
      { url: 'https://example.com/2', title: 'Two' },
    ]);
    expect(fallback.map((c) => c.index)).toEqual([1, 2]);
  });

  it('defers inline pill replacement while streaming and renders multiple small pills when done', () => {
    const { rerender } = render(
      <MarkdownRenderer
        useReactMarkdown
        isStreaming={true}
        content="This requires assent to become law. [1, 2]"
        citations={sampleCitations}
      />,
    );

    expect(screen.queryAllByTestId('inline-citation-pill')).toHaveLength(0);
    expect(screen.getByText(/become law\. \[1, 2\]/)).toBeInTheDocument();

    rerender(
      <MarkdownRenderer
        useReactMarkdown
        isStreaming={false}
        content="This requires assent to become law. [1, 2]"
        citations={sampleCitations}
      />,
    );

    const pills = screen.getAllByTestId('inline-citation-pill');
    expect(pills).toHaveLength(2);
    expect(pills[0]).toHaveAttribute('data-citation-index', '1');
    expect(pills[0]).toHaveAttribute('href', 'https://prsindia.org/bill');
    expect(pills[0]).toHaveTextContent('PRS Legislative Research');
    expect(pills[1]).toHaveAttribute('data-citation-index', '2');
    expect(pills[1]).toHaveAttribute('href', 'https://example.com/b');
    expect(pills[1]).toHaveTextContent('Second Source');
  });

  it('does not render bottom Sources section in AssistantMessage', () => {
    render(
      <MemoryRouter>
        <AssistantMessage
          isStreaming={false}
          message={{
            role: 'assistant',
            content: 'Answer [1]',
            citations: sampleCitations,
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByText('Sources:')).not.toBeInTheDocument();
  });

  it('injects #citation- links outside code blocks and removes commas between adjacent pills', () => {
    const input =
      'See [1], [2] and [1, 2], keep `[1]` in code and [existing](https://other.test).';
    const result = injectInlineCitations(input, sampleCitations);

    expect(result).toBe(
      'See [1](#citation-1) [2](#citation-2) and [1](#citation-1) [2](#citation-2), keep `[1]` in code and [existing](https://other.test).',
    );
  });
});
