import type {
  ArticleMediaItem,
  InfoboxRow,
  ParsedInfobox,
  ParsedReference,
  TocSection,
} from '../types/wiki';

export interface ParsedHtmlResult {
  cleanHtml: string;
  infobox: ParsedInfobox | null;
  references: ParsedReference[];
  images: ArticleMediaItem[];
  outgoingLinks: string[];
  wordCount: number;
  readingMinutes: number;
  filteredSections: TocSection[];
}

function fixUrl(url: string | null): string {
  if (!url) return '';
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `https://en.wikipedia.org${url}`;
  return url;
}

function fixSrcset(srcset: string | null): string {
  if (!srcset) return '';
  return srcset
    .split(',')
    .map((part) => {
      const trimmed = part.trim();
      if (trimmed.startsWith('//')) return `https:${trimmed}`;
      return trimmed;
    })
    .join(', ');
}

function rewriteLinksInElement(root: Element, lang: string): void {
  const anchors = root.querySelectorAll('a');
  anchors.forEach((a) => {
    const href = a.getAttribute('href') || '';

    if (href.startsWith('#cite_note-')) {
      a.setAttribute('data-cite-id', href.slice(1));
      a.setAttribute('href', href);
      return;
    }

    if (href.startsWith('#')) {
      a.setAttribute('href', href);
      return;
    }

    if (href.startsWith('/wiki/')) {
      const rawPath = href.slice('/wiki/'.length).split('#')[0];
      const decoded = decodeURIComponent(rawPath).replace(/_/g, ' ');
      const lower = decoded.toLowerCase();

      if (lower.startsWith('file:') || lower.startsWith('image:')) {
        const img = a.querySelector('img');
        if (img) {
          a.setAttribute('data-lightbox-trigger', 'true');
          a.removeAttribute('href');
          a.setAttribute('role', 'button');
          a.setAttribute('tabindex', '0');
          return;
        }
      }

      if (
        lower.startsWith('special:') ||
        lower.startsWith('help:') ||
        lower.startsWith('wikipedia:') ||
        lower.startsWith('template:') ||
        lower.startsWith('template_talk:') ||
        lower.startsWith('talk:') ||
        lower.startsWith('portal:') ||
        lower.startsWith('category:')
      ) {
        a.setAttribute('href', `https://${lang}.wikipedia.org${href}`);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        a.classList.add('external');
        return;
      }

      a.setAttribute('data-wiki-title', decoded);
      a.setAttribute('data-wiki-lang', lang);
      a.setAttribute('href', `#wiki/${encodeURIComponent(decoded)}`);
      return;
    }

    if (
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('//')
    ) {
      a.setAttribute('href', fixUrl(href));
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      a.classList.add('external');
    }
  });
}

function fixImagesInElement(root: Element): void {
  const images = root.querySelectorAll('img');
  images.forEach((img) => {
    const src = img.getAttribute('src');
    if (src) {
      img.setAttribute('src', fixUrl(src));
    }
    const srcset = img.getAttribute('srcset');
    if (srcset) {
      img.setAttribute('srcset', fixSrcset(srcset));
    }
    img.setAttribute('referrerpolicy', 'no-referrer');
    img.setAttribute('loading', 'lazy');
    if (!img.getAttribute('alt')) {
      img.setAttribute('alt', 'Encyclopedia illustration');
    }
  });
}

function extractInfobox(container: Element, lang: string): ParsedInfobox | null {
  const infoboxEl = container.querySelector('table.infobox');
  if (!infoboxEl) return null;

  rewriteLinksInElement(infoboxEl, lang);
  fixImagesInElement(infoboxEl);

  let title = '';
  const captionEl = infoboxEl.querySelector('caption');
  if (captionEl) {
    title = captionEl.textContent?.trim() || '';
  }

  let image: ParsedInfobox['image'] | undefined;
  const firstImg = infoboxEl.querySelector('.infobox-image img, td img');
  if (firstImg) {
    const src = firstImg.getAttribute('src') || '';
    const widthAttr = Number(firstImg.getAttribute('width') || '0');
    if (src && (!widthAttr || widthAttr >= 60)) {
      const imgCell = firstImg.closest('td');
      const captionNode =
        imgCell?.querySelector('.infobox-caption') ||
        imgCell?.querySelector('div:last-child');
      const captionText =
        captionNode && captionNode !== firstImg.parentElement
          ? captionNode.textContent?.trim()
          : '';
      image = {
        src,
        alt: firstImg.getAttribute('alt') || title || 'Infobox image',
        caption:
          captionText && captionText.length < 220 ? captionText : undefined,
      };
    }
  }

  const rows: InfoboxRow[] = [];
  const trs = infoboxEl.querySelectorAll('tr');
  trs.forEach((tr) => {
    if (
      tr.classList.contains('mergedtoprow') &&
      !tr.querySelector('th[scope="row"]') &&
      !tr.querySelector('td')
    ) {
      return;
    }

    const th = tr.querySelector('th');
    const td = tr.querySelector('td');

    if (!title && th && !td && tr.querySelectorAll('th').length === 1) {
      const candidate = th.textContent?.trim() || '';
      if (candidate && candidate.length < 100) {
        title = candidate;
      }
      return;
    }

    if (th && td) {
      const label = th.textContent?.replace(/\s+/g, ' ').trim() || '';
      td.querySelectorAll('style, script, .mw-editsection').forEach((el) =>
        el.remove()
      );
      const valueText = td.textContent?.replace(/\s+/g, ' ').trim() || '';
      const valueHtml = td.innerHTML.trim();

      if (label && valueText && label.length < 80 && rows.length < 24) {
        rows.push({
          label,
          valueHtml,
          valueText,
        });
      }
    }
  });

  infoboxEl.remove();

  if (!image && rows.length === 0) return null;

  return {
    title: title || undefined,
    image,
    rows,
  };
}

function extractReferences(container: Element, lang: string): ParsedReference[] {
  const refs: ParsedReference[] = [];
  const seenIds = new Set<string>();

  const refLists = container.querySelectorAll('ol.references');
  refLists.forEach((ol) => {
    const items = ol.querySelectorAll(':scope > li');
    items.forEach((li) => {
      const id = li.getAttribute('id') || `ref-${refs.length + 1}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);

      li.querySelectorAll('.mw-cite-backlink').forEach((b) => b.remove());
      li.querySelectorAll('style, script').forEach((s) => s.remove());
      rewriteLinksInElement(li, lang);

      const text = li.textContent?.replace(/\s+/g, ' ').trim() || '';
      const html = li.innerHTML.trim();
      if (text) {
        refs.push({
          id,
          number: refs.length + 1,
          html,
          text,
        });
      }
    });
  });

  container
    .querySelectorAll('.reflist, ol.references')
    .forEach((el) => el.remove());

  return refs;
}

function extractMediaItems(
  root: Element,
  infobox: ParsedInfobox | null
): ArticleMediaItem[] {
  const items: ArticleMediaItem[] = [];
  const seen = new Set<string>();

  if (infobox?.image?.src) {
    seen.add(infobox.image.src);
    items.push({
      src: infobox.image.src,
      alt: infobox.image.alt,
      caption: infobox.image.caption,
    });
  }

  root.querySelectorAll('figure, .thumb').forEach((fig) => {
    const img = fig.querySelector('img');
    if (!img) return;
    const src = img.getAttribute('src') || '';
    const width = Number(img.getAttribute('width') || '0');
    if (!src || seen.has(src) || (width > 0 && width < 80)) return;
    if (img.closest('.mwe-math-element')) return;
    seen.add(src);
    const caption = fig
      .querySelector('figcaption, .thumbcaption')
      ?.textContent?.replace(/\s+/g, ' ')
      .trim();
    items.push({
      src,
      alt: img.getAttribute('alt') || caption || 'Article figure',
      caption,
    });
  });

  return items;
}

function extractOutgoingLinks(root: Element): string[] {
  const links: string[] = [];
  const seen = new Set<string>();
  root.querySelectorAll('a[data-wiki-title]').forEach((a) => {
    const title = a.getAttribute('data-wiki-title')?.trim();
    if (!title) return;
    const key = title.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    links.push(title);
  });
  return links.slice(0, 18);
}

export function parseWikipediaHtml(
  rawHtml: string,
  rawSections: TocSection[],
  lang: string
): ParsedHtmlResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  const root = doc.querySelector('.mw-parser-output') || doc.body;

  const clutterSelectors = [
    '.mw-editsection',
    '.mw-empty-elt',
    '.navbox',
    '.vertical-navbox',
    '.sistersitebox',
    '.ambox',
    '.mbox-small',
    '.metadata',
    '.nomobile',
    '.noprint',
    '#toc',
    '.toc',
    'style',
    'script',
    'link',
    '.shortdescription',
    '#coordinates',
    '.geo-inline',
    '.mw-ext-cite-error',
  ];
  root.querySelectorAll(clutterSelectors.join(',')).forEach((el) => el.remove());

  const infobox = extractInfobox(root, lang);
  const references = extractReferences(root, lang);

  const removedAnchors = new Set<string>();
  const headings = root.querySelectorAll('h2, h3');
  headings.forEach((h) => {
    const headline = h.querySelector('.mw-headline') || h;
    const text = headline.textContent?.trim().toLowerCase() || '';
    const wrapper = h.closest('.mw-heading') || h;

    if (
      text === 'references' ||
      text === 'notes' ||
      text === 'citations' ||
      text === 'external links'
    ) {
      const next = wrapper.nextElementSibling;
      if (
        text === 'references' ||
        text === 'citations' ||
        !next ||
        next.matches('h2, .mw-heading2')
      ) {
        const id = headline.getAttribute('id');
        if (id) removedAnchors.add(id);
        wrapper.remove();
      }
    }
  });

  root.querySelectorAll('.mw-heading').forEach((wrap) => {
    const heading = wrap.querySelector('h1, h2, h3, h4, h5, h6');
    if (heading) {
      wrap.replaceWith(heading);
    }
  });

  root.querySelectorAll('.hatnote').forEach((el) => {
    el.className = 'wiki-hatnote';
  });

  root.querySelectorAll('table.wikitable').forEach((table) => {
    const wrapper = doc.createElement('div');
    wrapper.className = 'wiki-table-wrap';
    table.parentNode?.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });

  rewriteLinksInElement(root, lang);
  fixImagesInElement(root);

  root.querySelectorAll('p').forEach((p) => {
    if (!p.textContent?.trim() && !p.querySelector('img, svg')) {
      p.remove();
    }
  });

  const images = extractMediaItems(root, infobox);
  const outgoingLinks = extractOutgoingLinks(root);

  const plainText = (root.textContent || '').replace(/\s+/g, ' ').trim();
  const wordCount = plainText ? plainText.split(' ').length : 0;
  const readingMinutes = Math.max(1, Math.round(wordCount / 225));

  const filteredSections = rawSections.filter(
    (s) =>
      !removedAnchors.has(s.anchor) &&
      s.line.toLowerCase() !== 'references' &&
      s.line.toLowerCase() !== 'citations'
  );

  return {
    cleanHtml: root.innerHTML,
    infobox,
    references,
    images,
    outgoingLinks,
    wordCount,
    readingMinutes,
    filteredSections,
  };
}
