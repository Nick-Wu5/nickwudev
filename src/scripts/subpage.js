/** @typedef {import("../types/types.js").Entry} Entry */
/** @typedef {import("../types/types.js").ParagraphBlock} ParagraphBlock */
/** @typedef {import("../types/types.js").MediaBlock} MediaBlock */
import { formatDateRange } from "./dates.js";

/**
 * Escapes HTML-sensitive characters so authored content (title, dates,
 * tags, alt text) can be safely interpolated into a template string.
 *
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Renders the full header block for a work/project subpage: org logo,
 * vertical divider, title + date range, GitHub button (if the entry has a
 * repoUrl), and the tag pill row underneath — everything shown above the
 * body content.
 *
 * @param {Entry} data
 * @returns {string}
 */
export function renderHeader(data) {
  const { org, title, startDate, endDate, tags, repoUrl } = data;
  const dateRange = formatDateRange(startDate, endDate);

  const tagsHtml =
    tags && tags.length
      ? `<div class="subpage-tags">
        ${tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
      </div>`
      : "";

  const repoHtml = repoUrl
    ? `<a class="subpage-header-repo" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener" aria-label="View ${escapeHtml(org.name)} on GitHub" title="View on GitHub">
          <svg class="icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
        </a>`
    : "";

  return `
    <div class="subpage-header">
      <div class="subpage-header-top">
        <img class="subpage-header-logo" src="${escapeHtml(org.logoSrc)}" alt="${escapeHtml(org.logoAlt)}" />
        <div class="subpage-header-divider"></div>
        <div class="subpage-header-info">
          <h1>${escapeHtml(title)}</h1>
          <h2>${escapeHtml(dateRange)}</h2>
        </div>
        ${repoHtml}
      </div>
      ${tagsHtml}
    </div>
  `.trim();
}

/**
 * Renders a standalone tag row using .tags-row and .tag classes,
 * escaping each tag label before interpolation.
 *
 * @param {string[]} tags
 * @returns {string}
 */
export function renderTags(tags) {
  const tagsHTML = tags
    .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
    .join("");

  return `<div class="tags-row">${tagsHTML}</div>`;
}

/**
 * Escapes paragraph text, then turns [label](https://...) into a link.
 *
 * @param {string} text
 * @returns {string}
 */
export function renderText(text) {
  return escapeHtml(text).replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>',
  );
}

/**
 * Renders a single content block and fails loudly for unsupported
 * block types so content-authoring typos are caught early.
 *
 * @param {ParagraphBlock | MediaBlock} block
 * @returns {string}
 */
export function renderBlock(block) {
  switch (block.type) {
    case "paragraph":
      return `<p>${renderText(block.text)}</p>`;
    case "media": {
      const caption =
        typeof block.caption === "string" ? block.caption.trim() : "";
      const figcaption =
        caption.length > 0
          ? `<figcaption>${escapeHtml(caption)}</figcaption>`
          : "";

      return `<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}" loading="lazy" decoding="async" />${figcaption}</figure>`;
    }
    default: {
      const unknownType = /** @type {{ type?: string }} */ (block).type;
      throw new Error(`Unrecognized block type: ${String(unknownType)}`);
    }
  }
}

/**
 * Renders the .body-content wrapper containing all paragraph/media
 * blocks in the same order they are authored.
 *
 * @param {Array<ParagraphBlock | MediaBlock>} blocks
 * @returns {string}
 */
export function renderBody(blocks) {
  return `<div class="body-content">${blocks.map((block) => renderBlock(block)).join("")}</div>`;
}

/**
 * Renders the site-wide footer block shared by homepage and subpages,
 * including LinkedIn and Resume outbound links.
 *
 * @returns {string}
 */
export function renderFooter() {
  return `
		<div class="footer-link">
      <svg class="icon" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128,20A108,108,0,1,0,236,128,108.12,108.12,0,0,0,128,20Zm0,192a84,84,0,1,1,84-84A84.09,84.09,0,0,1,128,212Zm52-84a12,12,0,0,1-12,12H117l11.52,11.51a12,12,0,0,1-17,17l-32-32a12,12,0,0,1,0-17l32-32a12,12,0,0,1,17,17L117,116h51A12,12,0,0,1,180,128Z"/></svg>
      <a href="../../../index.html">Back Home</a>
    </div>`;
}

/**
 * Renders the subpage content-section by composing the rendered header
 * and body blocks. Outer container/header/footer wrappers are composed
 * by the caller.
 *
 * @param {Entry} data
 * @returns {string}
 */
export function renderSubpageHTML(data) {
  return `<div class="content-mount">${renderHeader(data)}${renderBody(data.body)}</div>`;
}
