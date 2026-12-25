import * as THREE from "three";
import configs from "./stickers.json";

// ================ Sticker Meshes ================

// Placements live in stickers.json. Edit them visually with `npm run stickers`.

/**
 * @typedef {Object} StickerConfig
 * @property {string} path - Image URL under /public
 * @property {"work"|"projects"|"me"} contentId - Tab the sticker opens
 * @property {string} cardId - Id of the entry it scrolls to
 * @property {number} x - Image center on the lid (positive is left, seen from behind)
 * @property {number} y - Image center, up from the hinge
 * @property {number} width
 * @property {number} [height] - Omit to use the image's own proportions
 * @property {number} rotation - Degrees, counterclockwise as seen on the lid
 */

export const stickerConfigs = /** @type {StickerConfig[]} */ (configs);
export const stickers = new THREE.Group();

export const LID_SURFACE_Z = -0.009;
const LAYER_GAP = 0.00001; // keeps overlapping stickers from flickering

const textureLoader = new THREE.TextureLoader();
const planeGeometry = new THREE.PlaneGeometry(1, 1);

/** @param {StickerConfig} config */
function createSticker(config) {
  const texture = textureLoader.load(config.path);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.1,
  });

  const mesh = new THREE.Mesh(planeGeometry, material);
  mesh.userData = {
    config,
    contentId: config.contentId,
    cardId: config.cardId,
    isHovered: false,
    hoverScale: 1,
  };
  return mesh;
}

/** Height of a sticker, falling back to its image's proportions. */
export function getStickerHeight(sticker) {
  const { width, height } = sticker.userData.config;
  if (height !== undefined) return height;
  const image = sticker.material.map.image;
  return image?.width ? (width * image.height) / image.width : width;
}

/** Moves every mesh to match its config. Later stickers sit on top. */
export function placeStickers() {
  stickers.children.forEach((sticker) => {
    const { config } = sticker.userData;
    const layer = stickerConfigs.indexOf(config);
    sticker.position.set(config.x, config.y, LID_SURFACE_Z - layer * LAYER_GAP);
    sticker.rotation.set(
      0,
      Math.PI,
      THREE.MathUtils.degToRad(config.rotation),
    );
    sticker.renderOrder = layer;
  });
}

stickerConfigs.forEach((config) => stickers.add(createSticker(config)));
placeStickers();

export function stickerUpdates() {
  const BASE_SCALE = 1;
  const HOVER_SCALE = 1.1;
  const EASE = 0.05;

  stickers.children.forEach((sticker) => {
    const { userData } = sticker;
    userData.hoverScale = THREE.MathUtils.lerp(
      userData.hoverScale,
      userData.isHovered ? HOVER_SCALE : BASE_SCALE,
      EASE,
    );
    sticker.scale.set(
      userData.config.width * userData.hoverScale,
      getStickerHeight(sticker) * userData.hoverScale,
      1,
    );
  });
}
