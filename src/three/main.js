import * as THREE from "three";
import { scene, renderer, camera, controls } from "./scene.js";
import { macbook } from "./macbook.js";
import { stickers, stickerUpdates } from "./stickers.js";
import { setLaptop, updateTooltip } from "./tooltip.js";
import { inject } from "@vercel/analytics";

inject();

// Attach the scene to the model section
const modelContainer = /** @type {HTMLElement} */ (
  document.querySelector(".model-section")
);
modelContainer.appendChild(renderer.domElement);

/** Matches the canvas and camera to the size of the model section. */
function updateViewport() {
  const width = modelContainer.clientWidth;
  const height = modelContainer.clientHeight;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  console.log("Updated viewport");

  camera.aspect = width / height;

  // TODO: update updateViewport() logic now that model never displays on mobile

  camera.updateProjectionMatrix(); // required after changing aspect — Three.js caches the projection matrix

  controls.update();
}

// Set initial camera postition / target
camera.position.set(0, 0.3, 0.6);
camera.lookAt(0, 0, 0);
controls.target.set(0, 0.025, -0.1);

const resizeObserver = new ResizeObserver(updateViewport);
resizeObserver.observe(modelContainer);
// window.addEventListener("resize", updateViewport);
updateViewport();

// Macbook
scene.add(macbook.scene);
macbook.scene.position.y = -0.1; // can tweak
macbook.scene.scale.setScalar(1.5);
const lid = /** @type {THREE.Object3D} */ (
  macbook.scene.children.find((child) => child.name === "lid_low001")
);

// Stickers
setLaptop(macbook.scene);
lid.add(stickers);

// Sticker editor: dev server only, open with /?edit (or `npm run stickers`)
if (
  import.meta.env.DEV &&
  new URLSearchParams(window.location.search).has("edit")
) {
  import("./stickerEditor.js").then((m) => m.startStickerEditor(lid));
}

// -- Testing Positioning  --

// Debug: marks the orbit/pivot point the camera targets.
// const pivotMarker = new THREE.Mesh(
//   new THREE.SphereGeometry(0.01, 16, 16),
//   new THREE.MeshBasicMaterial({ color: 0xff4d4d }),
// );
// pivotMarker.position.copy(controls.target);
// scene.add(pivotMarker);

// Debug: shows the world axes so you can see orientation in 3D space.
// const axesHelper = new THREE.AxesHelper(0.25);
// scene.add(axesHelper);

// -- Conditionally render mac only on desktop --

const isMobile = window.matchMedia("(max-width: 767px)");
/** @type {number} */
let frameId;
let isRenderingMac = !isMobile.matches;

isMobile.addEventListener("change", (mobile) => {
  if (mobile.matches && isRenderingMac) {
    cancelAnimationFrame(frameId);
    isRenderingMac = false;
  } else if (!mobile.matches && !isRenderingMac) {
    frameId = requestAnimationFrame(animate);
    isRenderingMac = true;
  }
});

// -- Animation Loop --

// Motion is scaled by elapsed time so it looks the same at any frame rate
const BASE_DAMPING = controls.dampingFactor;
const MAX_DELTA = 0.1; // avoids a jump after the tab was in the background
let lastTime = performance.now();

/**
 * Draws one frame, then schedules the next.
 *
 * @param {number} time - Frame timestamp in milliseconds
 */
function animate(time) {
  /** @type {number} Seconds since the last frame */
  const delta = THREE.MathUtils.clamp((time - lastTime) / 1000, 0, MAX_DELTA);
  lastTime = time;

  frameId = requestAnimationFrame(animate);
  renderer.render(scene, camera);
  stickerUpdates(delta);
  controls.dampingFactor = 1 - (1 - BASE_DAMPING) ** (delta * 60);
  controls.update(/** @type {any} */ (delta));
  updateTooltip();
}

if (isRenderingMac) frameId = requestAnimationFrame(animate);
