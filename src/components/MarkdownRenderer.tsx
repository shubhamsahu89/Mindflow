import React from 'react';
import { Check } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  onToggleTask?: (lineIndex: number) => void;
  onWikiLinkClick?: (title: string) => void;
  onTagClick?: (tag: string) => void;
  compact?: boolean;
}

/** Render inline markdown tokens safely without raw HTML injection */
function renderInline(
  text: string,
  onWikiLinkClick?: (title: string) => void,
  onTagClick?: (tag: string) => void
): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  // Matches: [[Wiki Link]], `code`, **bold**, *italic*, or #tag
  const regex = /(\[\[([^\]]+)\]\])|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|((?:^|\s)#([a-zA-Z][a-zA-Z0-9_-]{1,28})\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const linkTitle = match[2].trim();
      tokens.push(
        <button
          key={`wl-${keyIdx++}`}
          type="button"
          onClick={() => onWikiLinkClick?.(linkTitle)}
          className="inline font-medium text-blue-600 underline decoration-blue-600/30 underline-offset-3 hover:decoration-blue-600 dark:text-blue-400 dark:decoration-blue-400/35 dark:hover:decoration-blue-400 transition-colors cursor-pointer"
        >
          {linkTitle}
        </button>
      );
    } else if (match[3]) {
      tokens.push(
        <code
          key={`cd-${keyIdx++}`}
          className="font-mono text-[0.875em] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 dark:bg-zinc-800/90 dark:text-zinc-200"
        >
          {match[4]}
        </code>
      );
    } else if (match[5]) {
      tokens.push(
        <strong key={`bd-${keyIdx++}`} className="font-semibold text-zinc-950 dark:text-zinc-50">
          {match[6]}
        </strong>
      );
    } else if (match[7]) {
      tokens.push(
        <em key={`it-${keyIdx++}`} className="italic">
          {match[8]}
        </em>
      );
    } else if (match[9]) {
      const leadingSpace = match[9].startsWith(' ') ? ' ' : '';
      const tagName = match[10].toLowerCase();
      if (leadingSpace) tokens.push(leadingSpace);
      tokens.push(
        <button
          key={`tg-${keyIdx++}`}
          type="button"
          onClick={() => onTagClick?.(tagName)}
          className="inline text-blue-600/90 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors cursor-pointer"
        >
          #{tagName}
        </button>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function MarkdownRenderer({
  content,
  onToggleTask,
  onWikiLinkClick,
  onTagClick,
  compact = false,
}: MarkdownRendererProps) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      const startIdx = i;
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <pre
          key={`code-${startIdx}`}
          className="my-4 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 font-mono text-[13px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      i++;
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      blocks.push(
        <hr
          key={`hr-${i}`}
          className="my-6 border-0 border-t border-zinc-200 dark:border-zinc-800"
        />
      );
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <h1
            key={`h1-${i}`}
            className={`font-serif font-medium tracking-tight text-zinc-950 dark:text-zinc-50 ${
              compact ? 'text-lg mt-4 mb-2' : 'text-2xl mt-7 mb-3'
            }`}
          >
            {renderInline(text, onWikiLinkClick, onTagClick)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={`h2-${i}`}
            className={`font-serif font-medium tracking-tight text-zinc-900 dark:text-zinc-100 ${
              compact ? 'text-base mt-3.5 mb-1.5' : 'text-[20px] mt-6 mb-2.5'
            }`}
          >
            {renderInline(text, onWikiLinkClick, onTagClick)}
          </h2>
        );
      } else {
        blocks.push(
          <h3
            key={`h3-${i}`}
            className={`font-semibold text-zinc-900 dark:text-zinc-100 ${
              compact ? 'text-sm mt-3 mb-1' : 'text-base mt-5 mb-2'
            }`}
          >
            {renderInline(text, onWikiLinkClick, onTagClick)}
          </h3>
        );
      }
      i++;
      continue;
    }

    // Blockquote (clean framed quiet surface — no thick left accent stripe)
    if (line.trim().startsWith('> ')) {
      const quoteLines: string[] = [];
      const startIdx = i;
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${startIdx}`}
          className="my-4 rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-4 py-3 font-serif italic text-[15px] leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx} className={qIdx > 0 ? 'mt-1.5' : ''}>
              {renderInline(ql, onWikiLinkClick, onTagClick)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Checklist items
    const taskMatch = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      const taskItems: Array<{ idx: number; done: boolean; text: string }> = [];
      const startIdx = i;
      while (i < lines.length) {
        const tm = lines[i].match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
        if (!tm) break;
        taskItems.push({
          idx: i,
          done: tm[1].toLowerCase() === 'x',
          text: tm[2],
        });
        i++;
      }
      blocks.push(
        <ul key={`tasks-${startIdx}`} className="my-3 space-y-2">
          {taskItems.map((item) => (
            <li key={item.idx} className="flex items-start gap-1 leading-relaxed">
              <button
                type="button"
                onClick={() => onToggleTask?.(item.idx)}
                disabled={!onToggleTask}
                aria-label={item.done ? 'Mark task incomplete' : 'Mark task complete'}
                className={`-ml-2 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                  onToggleTask ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <span
                  className={`flex h-4.5 w-4.5 sm:h-4 sm:w-4 items-center justify-center rounded border transition-colors ${
                    item.done
                      ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                      : 'border-zinc-300 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500'
                  }`}
                >
                  {item.done && <Check className="h-3 w-3 stroke-[2.5]" />}
                </span>
              </button>
              <span
                className={`${
                  compact ? 'text-[13.5px]' : 'text-[15.5px]'
                } ${
                  item.done
                    ? 'line-through text-zinc-400 dark:text-zinc-500'
                    : 'text-zinc-800 dark:text-zinc-200'
                }`}
              >
                {renderInline(item.text, onWikiLinkClick, onTagClick)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      const startIdx = i;
      while (
        i < lines.length &&
        /^\s*[-*]\s+/.test(lines[i]) &&
        !/^\s*[-*]\s+\[[ xX]\]/.test(lines[i])
      ) {
        listItems.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${startIdx}`}
          className={`my-3 list-disc pl-5 space-y-1.5 text-zinc-800 dark:text-zinc-200 ${
            compact ? 'text-[13.5px]' : 'text-[15.5px] leading-[1.68]'
          }`}
        >
          {listItems.map((li, lIdx) => (
            <li key={lIdx}>{renderInline(li, onWikiLinkClick, onTagClick)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      const startIdx = i;
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${startIdx}`}
          className={`my-3 list-decimal pl-5 space-y-1.5 text-zinc-800 dark:text-zinc-200 ${
            compact ? 'text-[13.5px]' : 'text-[15.5px] leading-[1.68]'
          }`}
        >
          {listItems.map((li, lIdx) => (
            <li key={lIdx}>{renderInline(li, onWikiLinkClick, onTagClick)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    const startIdx = i;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3})\s+/.test(lines[i]) &&
      !lines[i].trim().startsWith('> ') &&
      !lines[i].trim().startsWith('```') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*([-*_])\1{2,}\s*$/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p
        key={`p-${startIdx}`}
        className={`my-3 text-zinc-800 dark:text-zinc-200 ${
          compact ? 'text-[13.5px] leading-relaxed' : 'text-[15.5px] leading-[1.72]'
        }`}
      >
        {renderInline(paraLines.join(' '), onWikiLinkClick, onTagClick)}
      </p>
    );
  }

  return <div className="min-w-0 break-words">{blocks}</div>;
}
