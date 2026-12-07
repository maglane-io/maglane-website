import { LINKS } from '../content';
import type { BlogPostMeta } from '../seo';

export interface ParsedBlogPost extends BlogPostMeta {
  order: number;
  html: string;
}

export interface RawBlogFile {
  fileName: string;
  raw: string;
}

const STATUS_YES_HTML =
  '<span class="blog-status blog-status-yes">' +
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
  '<path d="M3.25 8.5L6.5 11.75L12.75 4.75" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />' +
  '</svg>' +
  '<span class="sr-only">Yes</span>' +
  '</span>';

const STATUS_NO_HTML =
  '<span class="blog-status blog-status-no">' +
  '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
  '<path d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />' +
  '</svg>' +
  '<span class="sr-only">No</span>' +
  '</span>';

export function replaceStatusTokensPlain(text: string): string {
  return text.replace(/\{\{(yes|no)\}\}/g, (_match, kind: string) => (kind === 'yes' ? 'Yes' : 'No'));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugifyHeading(text: string): string {
  return replaceStatusTokensPlain(text)
    .toLowerCase()
    .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  return trimmed;
}

function parseFrontmatter(raw: string, fileName: string): { data: Record<string, string | string[]>; body: string } {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    throw new Error(`Blog file ${fileName} is missing YAML frontmatter.`);
  }
  const endIndex = normalized.indexOf('\n---\n', 4);
  if (endIndex === -1) {
    throw new Error(`Blog file ${fileName} has unterminated YAML frontmatter.`);
  }

  const header = normalized.slice(4, endIndex);
  const body = normalized.slice(endIndex + 5).trim();
  const data: Record<string, string | string[]> = {};

  let currentArrayKey: string | null = null;
  for (const line of header.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (currentArrayKey && /^\s*-\s+/.test(line)) {
      const item = unquote(line.replace(/^\s*-\s+/, ''));
      const arr = data[currentArrayKey];
      if (Array.isArray(arr)) arr.push(item);
      continue;
    }

    currentArrayKey = null;
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;
    const key = line.slice(0, colonIndex).trim();
    const rawValue = line.slice(colonIndex + 1).trim();

    if (rawValue === '') {
      data[key] = [];
      currentArrayKey = key;
    } else if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      const inner = rawValue.slice(1, -1).trim();
      data[key] = inner
        ? inner
            .split(',')
            .map((part) => unquote(part))
            .filter(Boolean)
        : [];
    } else {
      data[key] = unquote(rawValue);
    }
  }

  return { data, body };
}

function renderInline(text: string): string {
  // Protect inline code spans first so markdown characters inside code stay literal.
  const codeSpans: string[] = [];
  let output = text.replace(/`([^`]+)`/g, (_match, code: string) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `%%MAGLANE_CODE_${idx}%%`;
  });

  // Protect links before escaping so href attributes are safely encoded.
  const links: string[] = [];
  output = output.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)/g, (_match, label: string, href: string, title?: string) => {
    const idx = links.length;
    const safeHref = escapeHtml(href);
    const isExternal = /^https?:\/\//i.test(href) && !/^https:\/\/maglane\.io(\/|$)/i.test(href);
    const externalAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    // Render inline bold/italic/code inside link labels too.
    const renderedLabel = formatEmphasis(escapeHtml(label));
    links.push(`<a href="${safeHref}"${titleAttr}${externalAttrs}>${renderedLabel}</a>`);
    return `%%MAGLANE_LINK_${idx}%%`;
  });

  output = escapeHtml(output);
  output = formatEmphasis(output);
  output = output.replace(/\{\{(yes|no)\}\}/g, (_match, kind: string) =>
    kind === 'yes' ? STATUS_YES_HTML : STATUS_NO_HTML
  );

  // Restore links and inline code spans.
  output = output.replace(/%%MAGLANE_LINK_(\d+)%%/g, (_m, idx: string) => links[Number(idx)] ?? '');
  output = output.replace(/%%MAGLANE_CODE_(\d+)%%/g, (_m, idx: string) => codeSpans[Number(idx)] ?? '');
  return output;
}

function formatEmphasis(escaped: string): string {
  // Bold (**text**, allowing nested *italic*) then italic (*text*) without matching inside words/numbers.
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s([{"'—–>-])\*([^*\n]+?)\*(?=$|[\s.,;:!?)\]}"'—–<-])/g, '$1<em>$2</em>');
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i]!;
    if (escaped) {
      current += ch;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isBlockStarter(line: string, nextLine: string | undefined): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^```/.test(trimmed)) return true;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (/^>\s?/.test(trimmed)) return true;
  if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
  if (/^[-*+]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  if (trimmed.includes('|') && nextLine !== undefined && isTableSeparator(nextLine)) return true;
  return false;
}

export function renderMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  const usedIds = new Map<string, number>();

  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().split(/\s+/)[0] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i]!.trim().startsWith('```')) {
        codeLines.push(lines[i]!);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      const safeCode = escapeHtml(codeLines.join('\n'));
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      const langLabel = lang ? `<span class="blog-code-lang">${escapeHtml(lang)}</span>` : '';
      blocks.push(`<div class="blog-code">${langLabel}<pre><code${langClass}>${safeCode}</code></pre></div>`);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push('<hr />');
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const rawText = headingMatch[2]!.replace(/\s+#+\s*$/, '').trim();
      const baseId = slugifyHeading(rawText) || 'section';
      const count = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, count + 1);
      const id = count === 0 ? baseId : `${baseId}-${count + 1}`;
      blocks.push(`<h${level} id="${id}">${renderInline(rawText)}</h${level}>`);
      i += 1;
      continue;
    }

    // Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]!)) {
      const headers = splitTableRow(trimmed);
      const alignments = splitTableRow(lines[i + 1]!).map((cell) => {
        if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
        if (cell.endsWith(':')) return 'right';
        return '';
      });
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i]!.trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      const headCells = headers
        .map((cell, idx) => {
          const align = alignments[idx] ? ` style="text-align:${alignments[idx]}"` : '';
          return `<th scope="col"${align}>${renderInline(cell)}</th>`;
        })
        .join('');
      const bodyRows = rows
        .map((cells) => {
          const rendered = headers
            .map((_, idx) => {
              const align = alignments[idx] ? ` style="text-align:${alignments[idx]}"` : '';
              return `<td${align}>${renderInline(cells[idx] ?? '')}</td>`;
            })
            .join('');
          return `<tr>${rendered}</tr>`;
        })
        .join('');
      blocks.push(
        `<div class="blog-table-wrap"><table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`
      );
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i]!.trim())) {
        quoteLines.push(lines[i]!.trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const innerHtml = renderMarkdown(quoteLines.join('\n'));
      blocks.push(`<blockquote>${innerHtml}</blockquote>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i]!;
        if (/^\s*[-*+]\s+/.test(current)) {
          items.push(current.replace(/^\s*[-*+]\s+/, '').trim());
          i += 1;
        } else if (items.length > 0 && /^\s{2,}\S/.test(current)) {
          items[items.length - 1] += ` ${current.trim()}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i]!;
        if (/^\s*\d+\.\s+/.test(current)) {
          items.push(current.replace(/^\s*\d+\.\s+/, '').trim());
          i += 1;
        } else if (items.length > 0 && /^\s{2,}\S/.test(current)) {
          items[items.length - 1] += ` ${current.trim()}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ol>`);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && !isBlockStarter(lines[i]!, lines[i + 1])) {
      paraLines.push(lines[i]!.trim());
      i += 1;
    }
    blocks.push(`<p>${renderInline(paraLines.join(' '))}</p>`);
  }

  return blocks.join('\n');
}

function countWords(markdown: string): number {
  const plain = replaceStatusTokensPlain(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_|~-]/g, ' ');
  return plain
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function requireString(data: Record<string, string | string[]>, key: string, fileName: string): string {
  const value = data[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Blog file ${fileName} is missing required frontmatter field "${key}".`);
  }
  return value.trim();
}

export function parseBlogPost(file: RawBlogFile): ParsedBlogPost {
  const { data, body } = parseFrontmatter(file.raw, file.fileName);
  const title = replaceStatusTokensPlain(requireString(data, 'title', file.fileName));
  const description = replaceStatusTokensPlain(requireString(data, 'description', file.fileName));
  const slug =
    typeof data.slug === 'string' && data.slug.trim()
      ? data.slug.trim()
      : file.fileName.replace(/\.md$/i, '');
  const date = requireString(data, 'date', file.fileName);
  const updated = typeof data.updated === 'string' && data.updated.trim() ? data.updated.trim() : date;
  const author = typeof data.author === 'string' && data.author.trim() ? data.author.trim() : 'Kuucheen';
  const authorUrl =
    typeof data.authorUrl === 'string' && data.authorUrl.trim() ? data.authorUrl.trim() : LINKS.author;
  const tags = Array.isArray(data.tags)
    ? data.tags
    : typeof data.tags === 'string'
      ? data.tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];
  const order = typeof data.order === 'string' && /^\d+$/.test(data.order) ? Number(data.order) : 100;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(updated)) {
    throw new Error(`Blog file ${file.fileName} must use YYYY-MM-DD dates.`);
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    throw new Error(`Blog file ${file.fileName} has invalid slug "${slug}".`);
  }

  const wordCount = countWords(body);
  const readingMinutes = Math.max(1, Math.round(wordCount / 220));
  const html = renderMarkdown(body);

  return {
    slug,
    title,
    description,
    date,
    updated,
    author,
    authorUrl,
    tags,
    readingMinutes,
    wordCount,
    order,
    html,
  };
}
