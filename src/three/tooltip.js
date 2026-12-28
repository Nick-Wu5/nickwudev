import * as THREE from "three";
import { camera, renderer } from "./scene.js";
import { stickers } from "./stickers.js";

// ================ Sticker Tooltip ================

// A torn scrap of paper that names the hovered sticker.
// It sits beside the laptop, never on it, with a drawn arrow to the sticker.

/** @typedef {{left: number, right: number, top: number, bottom: number}} Box */
/** @typedef {"left" | "right" | "top" | "bottom"} Side */
/** @typedef {"highlight" | "underline" | "circle"} MarkStyle */
/** @typedef {{x: number, y: number}} Point */
/** @typedef {import("./stickers.js").StickerMesh} StickerMesh */
/** @typedef {import("./stickers.js").StickerData} StickerData */

/**
 * An object and the points on it that decide how much of the page it covers.
 *
 * @typedef {{mesh: THREE.Object3D, corners: THREE.Vector3[]}} Part
 */

/**
 * The space a note takes up once tilted, and where its paper sits inside that.
 *
 * @typedef {{width: number, height: number, paperX: number, paperY: number}} NoteSize
 */

/** @type {Side[]} */
const SIDES = ["left", "right", "top", "bottom"];
/**
 * isStacked: the note is above or below the laptop, not beside it.
 * outward: which way leads away from the laptop along the page's x or y axis.
 *
 * @type {Record<Side, {isStacked: boolean, outward: 1 | -1, opposite: Side}>}
 */
const SIDE_INFO = {
  left: { isStacked: false, outward: -1, opposite: "right" },
  right: { isStacked: false, outward: 1, opposite: "left" },
  top: { isStacked: true, outward: -1, opposite: "bottom" },
  bottom: { isStacked: true, outward: 1, opposite: "top" },
};
/** @type {MarkStyle[]} */
const MARKS = ["highlight", "underline", "circle"];
const LAPTOP_GAP = 34; // px between the paper and the laptop, less if it's tight
const PAGE_MARGIN = 10;
const TITLE_SLACK = 8; // empty line height under the title's text
const MAX_STACKED_RISE = 8; // px a wide note may slope, as height is tight there
const MAX_OFF_LINE = 0.3; // share of the arrow's length it may be off-level by
// before it stops leaving from the note's middle
const MISFIT_COST = 5000; // only use a side that's too small if they all are
const SWITCH_COST = 80; // how much better a side must be to move there mid-hover

const canHover = window.matchMedia("(hover: hover)");

const tooltip = document.createElement("div");
tooltip.className = "sticker-tooltip";
tooltip.setAttribute("aria-hidden", "true");
tooltip.innerHTML = `
  <div class="tooltip-position">
    <div class="tooltip-paper">
      <svg><path class="torn-paper" /><path class="pen-mark" /></svg>
      <span class="tooltip-label"></span>
      <span class="tooltip-caption"></span>
    </div>
  </div>
  <svg class="tooltip-arrow">
    <path class="arrow-casing arrow-line" pathLength="1" /><path class="arrow-casing arrow-head" />
    <path class="arrow-ink arrow-line" pathLength="1" /><path class="arrow-ink arrow-head" />
  </svg>`;
document.body.appendChild(tooltip);

/** @param {string} selector */
const find = (selector) =>
  /** @type {HTMLElement} */ (tooltip.querySelector(selector));
const position = find(".tooltip-position");
const paper = find(".tooltip-paper");
const label = find(".tooltip-label");
const caption = find(".tooltip-caption");
const scrap = find(".torn-paper");
const mark = find(".pen-mark");
const arrowLines = tooltip.querySelectorAll(".arrow-line");
const arrowHeads = tooltip.querySelectorAll(".arrow-head");

const title = /** @type {HTMLElement} */ (
  document.querySelector(".title-section")
);
const callToAction = /** @type {HTMLElement} */ (
  document.querySelector(".callToAction-section")
);
const sidePanel = /** @type {HTMLElement} */ (
  document.querySelector(".right-column")
);

/** @type {THREE.Object3D | null} */
let shownSticker = null;
/** @type {Side} */
let side = "right";
/** @type {Record<Side, NoteSize>} */
let sizes;
let tilt = 0; // degrees
let shownTilt = 0; // radians, after limiting for the side it's on
let lean = 0; // how far off-level the note sits, as a share of the arrow's length

/** @param {THREE.Object3D} sticker */
export function showTooltip(sticker) {
  const { config } = /** @type {StickerData} */ (sticker.userData);
  if (!config.label || !canHover.matches || !laptopParts.length) {
    return hideTooltip();
  }

  shownSticker = sticker;
  label.textContent = config.label;
  caption.textContent = config.caption ?? "";

  // Seeded by sticker, so each note looks different but never changes
  const random = seededRandom(config.cardId);
  const sign = () => (random() < 0.5 ? -1 : 1);
  tilt = sign() * (1.5 + random() * 3.5);
  lean = sign() * (0.15 + random() * 0.15);

  // Notes beside the laptop wrap; above and below there's less height, so don't
  const beside = measure("left");
  const stacked = measure("top");
  sizes = { left: beside, right: beside, top: stacked, bottom: stacked };

  const laptop = getLaptopBox();
  const target = getStickerBox(sticker);
  setSide(sticker, cheapestSide(laptop, target, getFreeArea()));
  updateTooltip();

  // Restart the entrance even when moving straight from one sticker to another
  tooltip.classList.remove("visible");
  void tooltip.offsetWidth;
  tooltip.classList.add("visible");
}

export function hideTooltip() {
  shownSticker = null;
  tooltip.classList.remove("visible");
}

/** Keeps the note beside the laptop. Runs every frame, since the laptop moves. */
export function updateTooltip() {
  if (!shownSticker) return;

  const area = getFreeArea();
  const laptop = getLaptopBox();
  const target = getStickerBox(shownSticker);

  const best = cheapestSide(laptop, target, area);
  const saving =
    sideCost(side, laptop, target, area) - sideCost(best, laptop, target, area);
  if (saving > SWITCH_COST) setSide(shownSticker, best);

  const { width, height } = sizes[side];
  const { x: targetX, y: targetY } = getCenter(target);
  // Sit nearly level with the sticker; the small offset gives the arrow its curve
  const { isStacked, outward } = SIDE_INFO[side];
  const reach =
    (laptop[side] - (isStacked ? targetY : targetX)) * outward + LAPTOP_GAP;
  let x = targetX - width / 2 + reach * lean;
  let y = targetY - height / 2 + reach * lean;
  if (side === "left") x = laptop.left - LAPTOP_GAP - width;
  if (side === "right") x = laptop.right + LAPTOP_GAP;
  if (side === "top") y = laptop.top - LAPTOP_GAP - height;
  if (side === "bottom") y = laptop.bottom + LAPTOP_GAP;
  x = clampInto(x, area.left, area.right - width);
  y = clampInto(y, area.top, area.bottom - height);

  const { paperX, paperY } = sizes[side];
  position.style.transform = `translate(${x + paperX}px, ${y + paperY}px)`;
  const note = { left: x, right: x + width, top: y, bottom: y + height };
  drawArrow(shownSticker, note, target);
}

// ================ Placement ================

/**
 * @param {THREE.Object3D} sticker
 * @param {Side} newSide
 */
function setSide(sticker, newSide) {
  side = newSide;
  measure(side);
  const { offsetWidth: width, offsetHeight: height } = paper;
  const { config } = /** @type {StickerData} */ (sticker.userData);
  const random = seededRandom(config.cardId);
  scrap.setAttribute("d", tornPath(width, height, 2, 3, random));

  const style = MARKS[stickers.children.indexOf(sticker) % MARKS.length];
  mark.setAttribute("class", `pen-mark ${style}`);
  mark.setAttribute("d", penMark(style));
}

/**
 * Lays the note out for a side and returns the space it takes up once tilted,
 * plus where the untilted paper sits inside that space.
 *
 * @param {Side} side
 * @returns {NoteSize}
 */
function measure(side) {
  const { isStacked } = SIDE_INFO[side];
  tooltip.classList.toggle("stacked", isStacked);
  const { offsetWidth, offsetHeight } = paper;

  const { degToRad, radToDeg } = THREE.MathUtils;
  const limit = isStacked ? MAX_STACKED_RISE / offsetWidth : Infinity;
  const angle = Math.min(Math.abs(degToRad(tilt)), limit);
  shownTilt = Math.sign(tilt) * angle;
  paper.style.setProperty("--tilt", `${radToDeg(shownTilt)}deg`);

  const extraWidth = offsetHeight * Math.sin(angle);
  const extraHeight = offsetWidth * Math.sin(angle);
  return {
    width: offsetWidth + extraWidth,
    height: offsetHeight + extraHeight,
    paperX: extraWidth / 2,
    paperY: extraHeight / 2,
  };
}

/**
 * Distance from the sticker to that side of the laptop, plus a heavy penalty
 * for any part of the note that wouldn't fit there.
 *
 * @param {Side} side
 * @param {Box} laptop
 * @param {Box} target
 * @param {Box} area
 * @returns {number} Lower is better
 */
function sideCost(side, laptop, target, area) {
  const { isStacked, outward } = SIDE_INFO[side];
  const size = isStacked ? sizes[side].height : sizes[side].width;
  const center = getCenter(target)[isStacked ? "y" : "x"];
  // The gap may shrink to fit, but the note may not touch the laptop
  const room = (area[side] - laptop[side]) * outward - 2;
  const distance = (laptop[side] - center) * outward;
  const overflow = Math.max(0, size - room);
  return distance + (overflow > 0 ? MISFIT_COST + overflow * 20 : 0);
}

/**
 * @param {Box} laptop
 * @param {Box} target
 * @param {Box} area
 * @returns {Side}
 */
function cheapestSide(laptop, target, area) {
  const cost = (/** @type {Side} */ s) => sideCost(s, laptop, target, area);
  return SIDES.reduce((best, s) => (cost(s) < cost(best) ? s : best));
}

/**
 * The page space a note may use: between the title, call to action and panel.
 *
 * @returns {Box}
 */
function getFreeArea() {
  const pageRight = sidePanel.classList.contains("open")
    ? sidePanel.getBoundingClientRect().left
    : window.innerWidth;
  return {
    left: PAGE_MARGIN,
    right: pageRight - PAGE_MARGIN,
    top: title.getBoundingClientRect().bottom - TITLE_SLACK,
    bottom: callToAction.getBoundingClientRect().top,
  };
}

/** @type {Part[]} */
const laptopParts = [];

/**
 * Tells the tooltip what to stay clear of. Call before attaching the stickers.
 *
 * main.js passes the model in because importing macbook.js here breaks Safari:
 * it mishandles a module with top-level await that two page scripts both reach.
 *
 * @param {THREE.Object3D} model
 */
export function setLaptop(model) {
  model.traverse(measurePart);
}

/**
 * Saves the corners of one piece of the laptop.
 *
 * @param {THREE.Object3D} part
 */
function measurePart(part) {
  if (!(part instanceof THREE.Mesh)) return;
  part.geometry.computeBoundingBox();
  const { min, max } = part.geometry.boundingBox;
  // Every mix of min and max gives the box's 8 corners. All are needed, since
  // any of them can end up outermost as the laptop turns
  /** @type {THREE.Vector3[]} */
  const corners = [];
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y])
      for (const z of [min.z, max.z]) corners.push(new THREE.Vector3(x, y, z));
  laptopParts.push({ mesh: part, corners });
}

/** @type {WeakMap<THREE.Object3D, THREE.Vector3[]>} */
const outlines = new WeakMap();

/**
 * Points around the visible artwork, since many images have clear padding.
 *
 * @param {THREE.Object3D} sticker
 * @returns {THREE.Vector3[]} In the sticker's own coordinates
 */
function getOutline(sticker) {
  const cached = outlines.get(sticker);
  if (cached) return cached;

  const { image } = /** @type {StickerMesh} */ (sticker).material.map;
  if (!image?.width) return [new THREE.Vector3()]; // still loading

  const SIZE = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = /** @type {CanvasRenderingContext2D} */ (
    canvas.getContext("2d")
  );
  context.drawImage(image, 0, 0, SIZE, SIZE);
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  const isSolid = (/** @type {number} */ x, /** @type {number} */ y) =>
    x >= 0 &&
    y >= 0 &&
    x < SIZE &&
    y < SIZE &&
    data[(y * SIZE + x) * 4 + 3] > 127;

  /** @type {THREE.Vector3[]} */
  const outline = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const isInside =
        isSolid(x - 1, y) &&
        isSolid(x + 1, y) &&
        isSolid(x, y - 1) &&
        isSolid(x, y + 1);
      if (!isSolid(x, y) || isInside) continue;
      outline.push(
        new THREE.Vector3((x + 0.5) / SIZE - 0.5, 0.5 - (y + 0.5) / SIZE, 0),
      );
    }
  }
  outlines.set(sticker, outline);
  return outline;
}

/**
 * @param {THREE.Object3D} sticker
 * @returns {Box}
 */
const getStickerBox = (sticker) =>
  getScreenBox([{ mesh: sticker, corners: getOutline(sticker) }]);

/**
 * The laptop as seen on the page, which the canvas may crop.
 *
 * @returns {Box}
 */
function getLaptopBox() {
  const box = getScreenBox(laptopParts);
  const canvas = renderer.domElement.getBoundingClientRect();
  return {
    left: Math.max(box.left, canvas.left),
    right: Math.min(box.right, canvas.right),
    top: Math.max(box.top, canvas.top),
    bottom: Math.min(box.bottom, canvas.bottom),
  };
}

const point = new THREE.Vector3();

/**
 * Projects a point on a mesh to page pixels.
 *
 * @param {THREE.Vector3} local
 * @param {THREE.Object3D} mesh
 * @param {DOMRect} canvas - The canvas's position on the page
 * @returns {Point}
 */
function toPage(local, mesh, canvas) {
  point.copy(local).applyMatrix4(mesh.matrixWorld).project(camera);
  return {
    x: canvas.left + ((point.x + 1) / 2) * canvas.width,
    y: canvas.top + ((1 - point.y) / 2) * canvas.height,
  };
}

/**
 * The smallest box on the page that holds every part.
 *
 * @param {Part[]} parts
 * @returns {Box}
 */
function getScreenBox(parts) {
  const canvas = renderer.domElement.getBoundingClientRect();
  const box = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  };
  for (const { mesh, corners } of parts) {
    for (const corner of corners) {
      const { x, y } = toPage(corner, mesh, canvas);
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
  }
  return box;
}

/**
 * @param {Box} box
 * @returns {Point}
 */
function getCenter(box) {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

/**
 * Like clamp, but keeps to the minimum when there isn't enough room.
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clampInto(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

// ================ Drawing ================

/**
 * A curved arrow from the note to the near edge of the sticker.
 *
 * @param {THREE.Object3D} sticker
 * @param {Box} note
 * @param {Box} target
 */
function drawArrow(sticker, note, target) {
  const HEAD_ANGLE = 0.5;
  const START_GAP = 5;
  const { x: targetX, y: targetY } = getCenter(target);
  const { x: noteX, y: noteY } = getCenter(note);
  const { isStacked, outward, opposite } = SIDE_INFO[side];
  const inward = -outward;

  // Start at the middle of the edge facing the laptop. When the page's edge has
  // pushed the note out of line, slide along toward the sticker, short of the corner
  const { offsetWidth, offsetHeight } = paper;
  const edgeLength = isStacked ? offsetWidth : offsetHeight;
  const offLine = isStacked ? targetX - noteX : targetY - noteY;
  const length = Math.abs((isStacked ? targetY : targetX) - note[opposite]);
  const slack = Math.max(0, Math.abs(offLine) - length * MAX_OFF_LINE);
  const slide = Math.sign(offLine) * Math.min(slack, edgeLength * 0.3);
  const depth = (isStacked ? offsetHeight : offsetWidth) / 2 + START_GAP;
  const localX = isStacked ? slide : depth * inward;
  const localY = isStacked ? depth * inward : slide;
  const cos = Math.cos(shownTilt);
  const sin = Math.sin(shownTilt);
  const startX = noteX + localX * cos - localY * sin;
  const startY = noteY + localX * sin + localY * cos;

  const distance = Math.hypot(startX - targetX, startY - targetY) || 1;
  const { x: endX, y: endY } = getEdgePoint(
    sticker,
    targetX,
    targetY,
    (startX - targetX) / distance,
    (startY - targetY) / distance,
  );

  // Head straight out from the note, then curve in to the sticker. Turning
  // earlier when the tip is far off-line keeps the bend under 45 degrees
  const ahead = Math.abs(isStacked ? endY - startY : endX - startX);
  const across = Math.abs(isStacked ? endX - startX : endY - startY);
  const straight = clampInto(ahead / 2, 0, ahead - across) * inward;
  const controlX = isStacked ? startX : startX + straight;
  const controlY = isStacked ? startY + straight : startY;

  const headLength = Math.min(
    13,
    Math.hypot(endX - startX, endY - startY) * 0.45,
  );
  const angle = Math.atan2(endY - controlY, endX - controlX);
  const barb = (/** @type {number} */ turn) =>
    `${endX - Math.cos(angle + turn) * headLength} ${endY - Math.sin(angle + turn) * headLength}`;

  const line = `M${startX} ${startY}Q${controlX} ${controlY} ${endX} ${endY}`;
  const head = `M${barb(HEAD_ANGLE)}L${endX} ${endY}L${barb(-HEAD_ANGLE)}`;
  arrowLines.forEach((path) => path.setAttribute("d", line));
  arrowHeads.forEach((path) => path.setAttribute("d", head));
}

/**
 * Where the artwork's edge is, going from its center in a direction.
 *
 * @param {THREE.Object3D} sticker
 * @param {number} centerX
 * @param {number} centerY
 * @param {number} dx - Direction, as a vector of length 1
 * @param {number} dy
 * @returns {Point}
 */
function getEdgePoint(sticker, centerX, centerY, dx, dy) {
  const canvas = renderer.domElement.getBoundingClientRect();
  let best = { x: centerX, y: centerY };
  let bestScore = -Infinity;
  for (const local of getOutline(sticker)) {
    const page = toPage(local, sticker, canvas);
    const along = (page.x - centerX) * dx + (page.y - centerY) * dy;
    const aside = Math.abs((page.x - centerX) * dy - (page.y - centerY) * dx);
    // The farthest outline point that is close to the line itself
    const score = along - aside * 3;
    if (score > bestScore) {
      bestScore = score;
      best = page;
    }
  }
  return best;
}

/**
 * Yellow pen around the name.
 *
 * @param {MarkStyle} style
 * @returns {string} SVG path data
 */
function penMark(style) {
  const {
    offsetLeft: x,
    offsetTop: y,
    offsetWidth: w,
    offsetHeight: h,
  } = label;
  if (style === "highlight") {
    return `M${x - 2} ${y + h * 0.76}L${x + w + 3} ${y + h * 0.7}`;
  }
  if (style === "underline") {
    const base = y + h;
    return `M${x} ${base}Q${x + w / 2} ${base - 5} ${x + w} ${base - 1}Q${x + w / 2} ${base - 1} ${x + w * 0.25} ${base + 4}`;
  }
  // A loose loop that overshoots where it started
  const left = x - 16;
  const right = x + w + 12;
  const top = y - 4;
  const bottom = y + h + 2;
  const middle = y + h / 2;
  return `M${x + w * 0.3} ${top + 2}C${left - 4} ${top} ${left - 4} ${bottom} ${x + w * 0.45} ${bottom}S${right + 6} ${middle + 6} ${right - 4} ${middle - 5}S${x + w * 0.5} ${top - 3} ${x + w * 0.18} ${top + 6}`;
}

/**
 * Outline of a rectangle with ragged edges.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} inset - Average distance in from the rectangle
 * @param {number} roughness - How far the tear wanders, in px
 * @param {() => number} random - Returns 0 to 1, like Math.random
 * @returns {string} SVG path data
 */
function tornPath(width, height, inset, roughness, random) {
  const STEP = 5;
  const right = width - inset;
  const bottom = height - inset;
  const corners = [
    [inset, inset],
    [right, inset],
    [right, bottom],
    [inset, bottom],
  ];

  /** @type {string[]} */
  const points = [];
  let drift = 0;
  corners.forEach(([x, y], i) => {
    const [nextX, nextY] = corners[(i + 1) % 4];
    const length = Math.hypot(nextX - x, nextY - y);
    const steps = Math.max(1, Math.round(length / STEP));
    for (let step = 0; step < steps; step++) {
      // A slow drift for the overall tear, plus small fibers on top
      drift = drift * 0.7 + (random() - 0.5) * roughness;
      const wobble = drift + (random() - 0.5) * roughness * 0.6;
      const t = (step + (random() - 0.5) * 0.5) / steps;
      const isHorizontal = i % 2 === 0;
      const px = x + (nextX - x) * t + (isHorizontal ? 0 : wobble);
      const py = y + (nextY - y) * t + (isHorizontal ? wobble : 0);
      points.push(`${px.toFixed(1)} ${py.toFixed(1)}`);
    }
  });
  return `M${points.join("L")}Z`;
}

/**
 * Like Math.random, but the same text always gives the same sequence.
 *
 * @param {string} text
 * @returns {() => number}
 */
function seededRandom(text) {
  let seed = 0;
  for (const char of text) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
