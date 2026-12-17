export type ScrollEdge = 'top' | 'bottom';

const PRIORITY_SELECTORS = [
  '.wysimark-editor-container',
  '.markdown-source-view .cm-scroller',
  '.markdown-preview-view',
];

function isElement(node: unknown): node is HTMLElement {
  return !!node && typeof node === 'object' && (node as { nodeType?: number }).nodeType === 1;
}

function isVisibleElement(el: HTMLElement): boolean {
  if (el.hidden) return false;
  const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
  return true;
}

function isScrollableY(el: HTMLElement): boolean {
  const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
  const overflowY = style?.overflowY ?? '';
  return /(?:auto|scroll|overlay)/.test(overflowY) && el.scrollHeight > el.clientHeight + 1;
}

export function findScrollContainer(root: ParentNode | null | undefined): HTMLElement | null {
  if (!root) return null;
  for (const selector of PRIORITY_SELECTORS) {
    const candidates = Array.from(root.querySelectorAll<HTMLElement>(selector));
    const visible = candidates.find(isVisibleElement);
    if (visible) return visible;
  }
  const viewContent = root.querySelector<HTMLElement>('.view-content');
  const start = viewContent && isVisibleElement(viewContent) ? viewContent : root;
  if (isElement(start) && isVisibleElement(start) && isScrollableY(start)) return start;
  const queue: Element[] = Array.from(start.children ?? []);
  while (queue.length) {
    const current = queue.shift()!;
    if (!isElement(current)) continue;
    if (current.matches?.('.glimmer-memo-bar, .glimmer-memo-scroll-controls, .suggestion-container, .menu, .popover')) continue;
    if (!isVisibleElement(current)) continue;
    if (isScrollableY(current)) return current;
    for (const child of Array.from(current.children ?? [])) queue.push(child);
  }
  return viewContent && isVisibleElement(viewContent) ? viewContent : null;
}

export function scrollMemo(root: ParentNode | null | undefined, edge: ScrollEdge): boolean {
  const target = findScrollContainer(root);
  if (!target) return false;
  const win = target.ownerDocument?.defaultView;
  const reduced = win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
  const top = edge === 'top' ? 0 : Math.max(0, target.scrollHeight - target.clientHeight);
  if (typeof target.scrollTo === 'function') target.scrollTo({ top, behavior });
  else target.scrollTop = top;
  return true;
}
