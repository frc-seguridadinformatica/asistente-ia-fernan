import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { isSafeHttpUrl } from '../utils/theme';

interface MessageMarkdownProps {
  content: string;
  invert?: boolean;
}

interface BlockSegment {
  type: 'text' | 'code';
  content: string;
  lang?: string;
}

function splitCodeBlocks(raw: string): BlockSegment[] {
  const segments: BlockSegment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match = regex.exec(raw);

  while (match) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: raw.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || 'código',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = regex.lastIndex;
    match = regex.exec(raw);
  }

  if (lastIndex < raw.length) {
    segments.push({ type: 'text', content: raw.slice(lastIndex) });
  }

  return segments;
}

function CodeBlock({
  code,
  lang,
}: {
  code: string;
  lang?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-3 w-full max-w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900 text-slate-100 dark:border-slate-700">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-3.5 py-2 text-xs text-slate-400">
        <span className="font-mono truncate">{lang || 'código'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>
      </div>
      <pre className="w-full max-w-full overflow-x-auto p-3 sm:p-3.5 font-mono text-[12px] sm:text-[13px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, invert?: boolean): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Matches `code`, **bold**, *italic*, or [label](url)
  const inlineRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match = inlineRegex.exec(text);
  let keyCounter = 0;

  while (match) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `tok_${keyCounter++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key}
          className={`rounded px-1.5 py-0.5 font-mono text-[0.88em] ${
            invert
              ? 'bg-white/15 text-white'
              : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={key} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        tokens.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }

    lastIndex = inlineRegex.lastIndex;
    match = inlineRegex.exec(text);
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function renderTextBlock(block: string, invert?: boolean): React.ReactNode {
  const lines = block.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let keyCounter = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const key = `list_${keyCounter++}`;
    if (listOrdered) {
      elements.push(
        <ol key={key} className="my-2 list-decimal space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item, invert)}</li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={key} className="my-2 list-disc space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item, invert)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);

    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) flushList();
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      continue;
    }

    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList();
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      continue;
    }

    flushList();

    if (!trimmed) {
      elements.push(<div key={`sp_${keyCounter++}`} className="h-2" />);
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'mt-3 mb-1.5 text-lg font-semibold font-display'
          : level === 2
          ? 'mt-3 mb-1 text-base font-semibold font-display'
          : 'mt-2 mb-1 text-sm font-semibold font-display';
      elements.push(
        <p key={`h_${keyCounter++}`} className={cls}>
          {renderInline(headingMatch[2], invert)}
        </p>
      );
      continue;
    }

    elements.push(
      <p key={`p_${keyCounter++}`} className="leading-relaxed">
        {renderInline(line, invert)}
      </p>
    );
  }

  flushList();
  return elements;
}

export const MessageMarkdown: React.FC<MessageMarkdownProps> = ({
  content,
  invert,
}) => {
  const segments = splitCodeBlocks(content);
  return (
    <div className="min-w-0 max-w-full space-y-1 text-[14.5px] sm:text-[15px] leading-relaxed [overflow-wrap:anywhere]">
      {segments.map((seg, index) =>
        seg.type === 'code' ? (
          <CodeBlock key={index} code={seg.content} lang={seg.lang} />
        ) : (
          <React.Fragment key={index}>
            {renderTextBlock(seg.content, invert)}
          </React.Fragment>
        )
      )}
    </div>
  );
};
