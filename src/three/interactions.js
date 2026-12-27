import * as THREE from "three";
import { camera, renderer, controls } from "./scene.js";
import { stickers } from "./stickers.js";
import { navigateCard } from "../scripts/cards.js";
import { syncButton } from "../scripts/slider.js";

// ================ Interactions ================

export const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener("pointerdown", onPointerDown);
document.addEventListener("mousemove", onMouseMove, false);
// No mousemove fires once the cursor leaves the window, so clear the hover here
document.documentElement.addEventListener("mouseleave", () =>
  setHoveredSticker(null),
);

const rightColumn = /** @type {HTMLElement} */ (
  document.getElementById("right-column")
);
const closeButton = /** @type {HTMLElement} */ (
  document.getElementById("close-button")
);

closeButton.addEventListener("click", () => {
  rightColumn.classList.remove("open");
});

// ================ Rotation ================

const CLICK_PAUSE_MS = 10000;
let clickPaused = false;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let resumeTimer;

/** The laptop turns unless a sticker is hovered or something was just clicked. */
function updateRotation() {
  controls.autoRotate = !hoveredSticker && !clickPaused;
}

// ================ Raycasting ================

/** @type {THREE.Object3D | null} */
let hoveredSticker = null;

/** @param {MouseEvent} event */
function onMouseMove(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  const mousePointer = getMouseVector2(event, rect);

  const [intersection] = checkRayIntersections(
    mousePointer,
    camera,
    raycaster,
    stickers,
  );

  setHoveredSticker(intersection?.object ?? null);
}

/** @param {THREE.Object3D | null} sticker */
function setHoveredSticker(sticker) {
  if (sticker === hoveredSticker) return;
  if (hoveredSticker) hoveredSticker.userData.isHovered = false;
  if (sticker) sticker.userData.isHovered = true;
  hoveredSticker = sticker;
  updateRotation();
}

/** @param {PointerEvent} event */
function onPointerDown(event) {
  // Pause rotation, restarting the countdown on every click
  clickPaused = true;
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    clickPaused = false;
    updateRotation();
  }, CLICK_PAUSE_MS);
  updateRotation();

  // Find intersections
  const rect = renderer.domElement.getBoundingClientRect();
  const coords = getMouseVector2(event, rect);
  const intersections = checkRayIntersections(
    coords,
    camera,
    raycaster,
    stickers,
  );

  if (intersections.length > 0) {
    const contentId = intersections[0].object.userData.contentId;
    const cardId = intersections[0].object.userData.cardId;
    console.log(contentId);

    if (cardId === "github") {
      window.open("https://github.com/Nick-Wu5", "_blank", "noopener");
      return;
    }

    const panelAlreadyOpen = rightColumn.classList.contains("open");
    /** @type {Promise<void>} */
    const panelReady = panelAlreadyOpen
      ? Promise.resolve()
      : new Promise((resolve) => {
          rightColumn.addEventListener("transitionend", function handler(e) {
            if (e.target === rightColumn) {
              rightColumn.removeEventListener("transitionend", handler);
              syncButton(contentId);
              resolve();
            }
          });
        });

    navigateCard(contentId, cardId, panelReady);
    syncButton(contentId);
    rightColumn.classList.add("open");
  }
}

// ================ Utils ================

/**
 * Converts a mouse position to the -1 to 1 range the raycaster expects.
 *
 * @param {MouseEvent} event
 * @param {DOMRect} bounds - The canvas's position on the page
 */
function getMouseVector2(event, bounds) {
  const mousePointer = new THREE.Vector2();

  mousePointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  mousePointer.y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);

  return mousePointer;
}

/**
 * Finds everything under the pointer, closest first.
 *
 * @param {THREE.Vector2} mousePointer
 * @param {THREE.Camera} camera
 * @param {THREE.Raycaster} raycaster
 * @param {THREE.Object3D} scene
 */
function checkRayIntersections(mousePointer, camera, raycaster, scene) {
  raycaster.setFromCamera(mousePointer, camera);
  return raycaster.intersectObjects(scene.children, true);
}
