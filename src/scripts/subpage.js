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
 * vertical divider, title + date range, and the tag pill row underneath —
 * everything shown above the body content.
 *
 * @param {Entry} data
 * @returns {string}
 */
export function renderHeader(data) {
  const { org, title, startDate, endDate, tags } = data;
  const dateRange = formatDateRange(startDate, endDate);

  const tagsHtml =
    tags && tags.length
      ? `<div class="subpage-tags">
        ${tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
      </div>`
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
 * Renders a single content block and fails loudly for unsupported
 * block types so content-authoring typos are caught early.
 *
 * @param {ParagraphBlock | MediaBlock} block
 * @returns {string}
 */
export function renderBlock(block) {
  switch (block.type) {
    case "paragraph":
      return `<p>${escapeHtml(block.text)}</p>`;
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
