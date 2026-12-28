// Reads and writes src/three/stickers.json. Shared by the dev-server save
// endpoint and `npm run new`, so both produce the same tidy format.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** @typedef {import("../src/three/stickers.js").StickerConfig} StickerConfig */

/** Absolute path to stickers.json. */
export const STICKER_FILE = fileURLToPath(
  new URL("../src/three/stickers.json", import.meta.url),
);

/**
 * @param {number} value
 * @param {number} digits - Decimal places to keep
 */
const round = (value, digits) => Number(value.toFixed(digits));

/**
 * One sticker per line, so moving a sticker is a one-line diff.
 *
 * @param {StickerConfig[]} stickers
 * @returns {string} The full text of stickers.json
 */
export function formatStickers(stickers) {
  const lines = stickers.map((s) => {
    const { path, contentId, cardId, label, caption } = s;
    const { x, y, width, height, rotation } = s;
    for (const value of [x, y, width, rotation, height ?? 0]) {
      if (!Number.isFinite(value)) throw new Error(`Bad number in ${path}`);
    }
    return `  ${JSON.stringify({
      path,
      contentId,
      cardId,
      label,
      caption,
      x: round(x, 4),
      y: round(y, 4),
      width: round(width, 4),
      // No height means "use the image's own proportions"
      ...(height === undefined ? {} : { height: round(height, 4) }),
      rotation: round(rotation, 2),
    })}`;
  });
  return `[\n${lines.join(",\n")}\n]\n`;
}

/** @returns {StickerConfig[]} */
export const readStickers = () => JSON.parse(readFileSync(STICKER_FILE, "utf8"));

/** @param {StickerConfig[]} stickers */
export const writeStickers = (stickers) =>
  writeFileSync(STICKER_FILE, formatStickers(stickers));
