export type EmailTemplateBlock = { type: 'heading' | 'paragraph' | 'button' | 'image' | 'divider'; text: string; href?: string };

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function blocksToHtml(blocks: EmailTemplateBlock[]): string {
  const content = blocks.map((block) => {
    if (block.type === 'heading') return `<h1 style="font-size:26px;margin:0 0 18px;color:#040B32">${escapeHtml(block.text)}</h1>`;
    if (block.type === 'button') return `<p style="margin:24px 0"><a href="${escapeHtml(block.href || '#')}" style="display:inline-block;background-color:#098A9E;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">${escapeHtml(block.text)}</a></p>`;
    if (block.type === 'image') return `<p style="margin:16px 0"><img src="${escapeHtml(block.href || '')}" alt="${escapeHtml(block.text)}" style="display:block;max-width:100%;height:auto"></p>`;
    if (block.type === 'divider') return '<hr style="border:0;border-top:1px solid #d7dae3;margin:24px 0">';
    return `<p style="margin:0 0 16px">${escapeHtml(block.text)}</p>`;
  }).join('');
  return `<div style="font-family:Inter,Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;padding:32px;color:#3A4260;line-height:1.6">${content}</div>`;
}

/** Convert only content whose structure the visual editor can represent without dropping text or links. */
export function htmlToBlocks(html: string): EmailTemplateBlock[] | null {
  if (typeof DOMParser === 'undefined') return null;
  const document = new DOMParser().parseFromString(html, 'text/html');
  if (document.querySelector('script,style,table,ul,ol,blockquote,video,audio,iframe,svg,form')) return null;
  const blocks: EmailTemplateBlock[] = [];
  const visit = (node: Node): boolean => {
    if (node.nodeType === Node.TEXT_NODE) return !(node.textContent ?? '').trim();
    if (!(node instanceof Element)) return true;
    const tag = node.tagName.toLowerCase();
    if (tag === 'div' || tag === 'section') return [...node.childNodes].every(visit);
    if (tag === 'hr') { blocks.push({ type: 'divider', text: '' }); return true; }
    if (['h1', 'h2', 'h3'].includes(tag)) { blocks.push({ type: 'heading', text: node.textContent ?? '' }); return !node.querySelector('img,a,br'); }
    if (tag !== 'p') return false;
    const image = node.querySelector('img');
    if (image) {
      if (node.querySelectorAll('img').length !== 1 || node.textContent?.trim()) return false;
      blocks.push({ type: 'image', text: image.getAttribute('alt') ?? '', href: image.getAttribute('src') ?? '' });
      return true;
    }
    const link = node.querySelector('a');
    if (link) {
      if (node.querySelectorAll('a').length !== 1 || [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim())) return false;
      blocks.push({ type: 'button', text: link.textContent ?? '', href: link.getAttribute('href') ?? '' });
      return true;
    }
    if (node.querySelector('br')) return false;
    blocks.push({ type: 'paragraph', text: node.textContent ?? '' });
    return true;
  };
  if (![...document.body.childNodes].every(visit) || blocks.length === 0) return null;
  return blocks;
}
