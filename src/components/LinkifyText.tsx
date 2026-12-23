import React from 'react';

interface LinkifyTextProps {
  text: string;
  className?: string;
}

const URL_TOKEN_REGEX = /(https?:\/\/[^\s<>"{}|\\^`[\]]+|www\.[^\s<>"{}|\\^`[\]]+)/gi;

function splitTrailingPunctuation(raw: string): { url: string; trailing: string } {
  let url = raw;
  let trailing = '';
  while (url.length > 0 && /[.,!?;:)'"\]]$/.test(url)) {
    const last = url[url.length - 1];
    // Preserve balanced closing parens in URLs like Wikipedia links
    if (last === ')') {
      const openCount = (url.match(/\(/g) || []).length;
      const closeCount = (url.match(/\)/g) || []).length;
      if (closeCount <= openCount) break;
    }
    trailing = last + trailing;
    url = url.slice(0, -1);
  }
  return { url, trailing };
}

function toSafeHref(url: string): string | null {
  const candidate = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export const LinkifyText: React.FC<LinkifyTextProps> = ({ text, className }) => {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  const regex = new RegExp(URL_TOKEN_REGEX.source, 'gi');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const rawToken = match[0];

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const { url, trailing } = splitTrailingPunctuation(rawToken);
    const safeHref = toSafeHref(url);

    if (safeHref) {
      let isSameOrigin = false;
      try {
        isSameOrigin =
          typeof window !== 'undefined' &&
          new URL(safeHref).origin === window.location.origin;
      } catch {
        isSameOrigin = false;
      }

      nodes.push(
        <a
          key={`${start}-${safeHref}`}
          href={safeHref}
          target={isSameOrigin ? undefined : '_blank'}
          rel={isSameOrigin ? undefined : 'noopener noreferrer'}
          onClick={(e) => {
            e.stopPropagation();
            if (isSameOrigin) {
              try {
                const parsed = new URL(safeHref);
                e.preventDefault();
                window.history.pushState({}, '', `${parsed.pathname}${parsed.search}${parsed.hash}`);
                window.dispatchEvent(new PopStateEvent('popstate'));
              } catch {
                // fallback to default navigation
              }
            }
          }}
          className="text-emerald-400 hover:text-emerald-300 underline decoration-emerald-500/50 underline-offset-2 break-all transition-colors"
        >
          {url}
        </a>
      );
      if (trailing) {
        nodes.push(trailing);
      }
    } else {
      nodes.push(rawToken);
    }

    lastIndex = start + rawToken.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <span className={className}>{nodes}</span>;
};
