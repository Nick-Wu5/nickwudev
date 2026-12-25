import * as THREE from "three";
import { camera, controls, renderer } from "./scene.js";
import {
  LID_SURFACE_Z,
  getStickerHeight,
  placeStickers,
  stickerConfigs,
  stickers,
} from "./stickers.js";
import "./stickerEditor.css";

// ================ Sticker Editor (dev only) ================
//
// Positions here are { u, v }: u is right and v is up as you look at the lid.
// The lid faces away from the model's front, so u is the config's -x.

const LID = { left: -0.156, right: 0.156, bottom: -0.002, top: 0.218 };
const SNAP_PX = 6;
const SNAP_DEGREES = 3;
const NUDGE = 0.0005;

export function startStickerEditor(lid) {
  const container = renderer.domElement.parentElement;
  const lidCenter = {
    u: (LID.left + LID.right) / 2,
    v: (LID.bottom + LID.top) / 2,
  };

  let selected = null;
  let drag = null;
  let guides = [];
  let history = [];
  let saved = JSON.stringify(stickerConfigs);
  let message = "";

  // -- Page setup --

  container.classList.add("editing");
  container.insertAdjacentHTML(
    "beforeend",
    `<svg class="sticker-overlay"></svg>
     <div class="sticker-panel">
       <p></p>
       <button data-action="save">Save</button>
       <button data-action="undo">Undo</button>
       <button data-action="face">Face lid</button>
       <button data-action="back">Send back</button>
       <button data-action="front">Bring front</button>
       <button data-action="proportions">Reset proportions</button>
       <small>Drag to move, corner to resize, top dot to rotate.
         Hold Alt to turn off snapping.
         Arrows nudge (Shift for bigger steps).
         Cmd/Ctrl+S saves, Cmd/Ctrl+Z undoes.
         Drag empty space to look around.</small>
     </div>`,
  );
  const overlay = container.querySelector(".sticker-overlay");
  const panel = container.querySelector(".sticker-panel");
  const readout = panel.querySelector("p");

  // Clicking a sticker resumes auto-rotation later, so zero the speed too
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0;
  controls.minPolarAngle = 0;
  controls.maxPolarAngle = Math.PI;

  function faceLid() {
    lid.updateWorldMatrix(true, false);
    const center = toWorld(lidCenter);
    const halfWidth = center.distanceTo(toWorld({ u: LID.right, v: lidCenter.v }));
    const halfHeight = center.distanceTo(toWorld({ u: 0, v: LID.top }));
    const fit = Math.max(
      halfHeight,
      halfWidth / (container.clientWidth / container.clientHeight),
    );
    const distance =
      (fit * 1.25) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const outward = new THREE.Vector3(0, 0, -1).transformDirection(
      lid.matrixWorld,
    );
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(outward, distance);
    controls.update();
  }
  new ResizeObserver(faceLid).observe(container);

  // -- Coordinates --

  function toWorld({ u, v }) {
    return new THREE.Vector3(-u, v, LID_SURFACE_Z).applyMatrix4(
      lid.matrixWorld,
    );
  }

  function toScreen(point) {
    const p = toWorld(point).project(camera);
    return {
      x: ((p.x + 1) / 2) * container.clientWidth,
      y: ((1 - p.y) / 2) * container.clientHeight,
    };
  }

  /** Where the pointer lands on the lid's surface. */
  function toLid(event) {
    const rect = container.getBoundingClientRect();
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const { origin, direction } = raycaster.ray.applyMatrix4(
      lid.matrixWorld.clone().invert(),
    );
    const t = (LID_SURFACE_Z - origin.z) / direction.z;
    return { u: -(origin.x + direction.x * t), v: origin.y + direction.y * t };
  }

  // -- Visible artwork --

  // Many images have transparent padding, so measure the part you can see
  const artworkCache = new Map();
  function getArtwork(sticker) {
    const full = { left: -0.5, right: 0.5, bottom: -0.5, top: 0.5 };
    const image = sticker.material.map.image;
    if (!image?.width) return full;
    if (artworkCache.has(sticker)) return artworkCache.get(sticker);

    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);
    let [minX, maxX, minY, maxY] = [size, -1, size, -1];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (data[(y * size + x) * 4 + 3] < 26) continue; // matches alphaTest
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    const artwork =
      maxX < 0
        ? full
        : {
            left: minX / size - 0.5,
            right: (maxX + 1) / size - 0.5,
            top: 0.5 - minY / size,
            bottom: 0.5 - (maxY + 1) / size,
          };
    artworkCache.set(sticker, artwork);
    return artwork;
  }

  /** Corners of the visible artwork: top-left, top-right, bottom-right, bottom-left. */
  function getCorners(sticker) {
    const { config } = sticker.userData;
    const { left, right, top, bottom } = getArtwork(sticker);
    const height = getStickerHeight(sticker);
    const angle = THREE.MathUtils.degToRad(config.rotation);
    return [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ].map(([x, y]) => {
      const px = x * config.width;
      const py = y * height;
      return {
        u: -config.x + px * Math.cos(angle) - py * Math.sin(angle),
        v: config.y + px * Math.sin(angle) + py * Math.cos(angle),
      };
    });
  }

  /** Left/center/right and bottom/middle/top lines of the visible artwork. */
  function getSnapLines(sticker) {
    const corners = getCorners(sticker);
    const lines = (values) => {
      const min = Math.min(...values);
      const max = Math.max(...values);
      return [min, (min + max) / 2, max];
    };
    return {
      u: lines(corners.map((c) => c.u)),
      v: lines(corners.map((c) => c.v)),
    };
  }

  function stickerAt(point) {
    const contains = (sticker) => {
      const corners = getCorners(sticker);
      return corners.every((a, i) => {
        const b = corners[(i + 1) % 4];
        return (
          (b.u - a.u) * (point.v - a.v) - (b.v - a.v) * (point.u - a.u) <= 0
        );
      });
    };
    return stickers.children
      .filter(contains)
      .sort((a, b) => b.renderOrder - a.renderOrder)[0];
  }

  // -- Editing --

  const snapshot = () => stickerConfigs.map((c) => ({ ref: c, copy: { ...c } }));

  function undo() {
    const previous = history.pop();
    if (!previous) return;
    previous.forEach(({ ref, copy }, i) => {
      if (copy.height === undefined) delete ref.height;
      stickerConfigs[i] = Object.assign(ref, copy);
    });
    placeStickers();
  }

  function edit(change) {
    history.push(snapshot());
    change(selected.userData.config);
    placeStickers();
  }

  function snapPosition(config) {
    const a = toScreen(lidCenter);
    const b = toScreen({ u: lidCenter.u + 0.01, v: lidCenter.v });
    const threshold = (SNAP_PX * 0.01) / Math.hypot(a.x - b.x, a.y - b.y);
    const own = getSnapLines(selected);
    const others = stickers.children
      .filter((s) => s !== selected)
      .map(getSnapLines);

    guides = [];
    for (const axis of ["u", "v"]) {
      let best = null;
      for (const target of [lidCenter[axis], ...others.flatMap((o) => o[axis])]) {
        for (const line of own[axis]) {
          const offset = target - line;
          if (Math.abs(offset) > threshold) continue;
          if (!best || Math.abs(offset) < Math.abs(best.offset)) {
            best = { offset, target };
          }
        }
      }
      if (!best) continue;
      if (axis === "u") config.x -= best.offset;
      else config.y += best.offset;
      guides.push({ axis, at: best.target });
    }
  }

  function onPointerDown(event) {
    if (panel.contains(event.target)) return;
    const point = toLid(event);
    const handle = event.target.dataset?.handle;
    if (!handle) selected = stickerAt(point) ?? null;
    if (!selected) return; // let OrbitControls look around

    event.stopPropagation();
    event.preventDefault();
    drag = {
      mode: handle ?? "move",
      point,
      start: { ...selected.userData.config },
      before: snapshot(),
      moved: false,
    };
    container.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag) return;
    event.stopPropagation();
    if (!drag.moved) {
      drag.moved = true;
      history.push(drag.before);
    }

    const { config } = selected.userData;
    const { start, mode } = drag;
    const point = toLid(event);
    const center = { u: -start.x, v: start.y };
    guides = [];

    if (mode === "move") {
      config.x = start.x - (point.u - drag.point.u);
      config.y = start.y + (point.v - drag.point.v);
      if (!event.altKey) snapPosition(config);
    } else if (mode === "scale") {
      const distance = (p) => Math.hypot(p.u - center.u, p.v - center.v);
      const ratio = distance(point) / distance(drag.point);
      const scale = Math.max(ratio, 0.01 / start.width);
      config.width = start.width * scale;
      if (start.height !== undefined) config.height = start.height * scale;
    } else {
      const angle = (p) => Math.atan2(p.v - center.v, p.u - center.u);
      const turned = THREE.MathUtils.radToDeg(angle(point) - angle(drag.point));
      let rotation = start.rotation + turned;
      const nearest = Math.round(rotation / 15) * 15;
      if (!event.altKey && Math.abs(rotation - nearest) < SNAP_DEGREES) {
        rotation = nearest;
      }
      config.rotation = THREE.MathUtils.euclideanModulo(rotation + 180, 360) - 180;
    }
    placeStickers();
  }

  function onPointerUp() {
    drag = null;
    guides = [];
  }

  async function save() {
    const body = JSON.stringify(stickerConfigs);
    try {
      const response = await fetch("/__stickers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!response.ok) throw new Error(await response.text());
      saved = body;
      message = "";
    } catch (error) {
      message = `Save failed: ${error.message}`;
    }
  }

  function moveLayer(toFront) {
    edit((config) => {
      stickerConfigs.splice(stickerConfigs.indexOf(config), 1);
      if (toFront) stickerConfigs.push(config);
      else stickerConfigs.unshift(config);
    });
  }

  const actions = {
    save,
    undo,
    face: faceLid,
    back: () => selected && moveLayer(false),
    front: () => selected && moveLayer(true),
    proportions: () => selected && edit((config) => delete config.height),
  };

  panel.addEventListener("click", (event) => {
    actions[/** @type {HTMLElement} */ (event.target).dataset.action]?.();
  });

  window.addEventListener("keydown", (event) => {
    const command = event.metaKey || event.ctrlKey;
    const step = event.shiftKey ? NUDGE * 10 : NUDGE;
    const nudges = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (command && event.key === "s") save();
    else if (command && event.key === "z") undo();
    else if (event.key === "Escape") selected = null;
    else if (selected && !drag && nudges[event.key]) {
      const [x, y] = nudges[event.key];
      edit((config) => {
        config.x += x;
        config.y += y;
      });
    } else return;
    event.preventDefault();
  });

  // Capture phase: runs before OrbitControls and the site's click handling
  container.addEventListener("pointerdown", onPointerDown, true);
  container.addEventListener("pointermove", onPointerMove, true);
  container.addEventListener("pointerup", onPointerUp, true);
  container.addEventListener("pointercancel", onPointerUp, true);
  // No hover growth while editing
  window.addEventListener("mousemove", (e) => e.stopPropagation(), true);

  const isDirty = () => JSON.stringify(stickerConfigs) !== saved;
  window.addEventListener("beforeunload", (event) => {
    if (isDirty()) event.preventDefault();
  });

  // -- Overlay --

  function drawOverlay() {
    requestAnimationFrame(drawOverlay);

    let svg = guides
      .map(({ axis, at }) => {
        const vertical = axis === "u";
        const a = toScreen(vertical ? { u: at, v: LID.bottom } : { u: LID.left, v: at });
        const b = toScreen(vertical ? { u: at, v: LID.top } : { u: LID.right, v: at });
        return `<line class="guide" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" />`;
      })
      .join("");

    let text = "Click a sticker to select it.";
    if (selected) {
      const { config } = selected.userData;
      const corners = getCorners(selected).map(toScreen);
      const [topLeft, topRight, bottomRight, bottomLeft] = corners;
      const top = {
        x: (topLeft.x + topRight.x) / 2,
        y: (topLeft.y + topRight.y) / 2,
      };
      const side = {
        x: topLeft.x - bottomLeft.x,
        y: topLeft.y - bottomLeft.y,
      };
      const length = Math.hypot(side.x, side.y) || 1;
      const rotate = {
        x: top.x + (side.x / length) * 22,
        y: top.y + (side.y / length) * 22,
      };
      svg += `
        <polygon points="${corners.map((c) => `${c.x},${c.y}`).join(" ")}" />
        <circle data-handle="scale" cx="${bottomRight.x}" cy="${bottomRight.y}" r="6" />
        <circle data-handle="rotate" cx="${rotate.x}" cy="${rotate.y}" r="6" />`;
      text = `${config.contentId} / ${config.cardId}
        x ${config.x.toFixed(4)}, y ${config.y.toFixed(4)}
        width ${config.width.toFixed(4)}, rotation ${config.rotation.toFixed(1)}°`;
    }
    overlay.innerHTML = svg;
    readout.textContent = `${text}\n${message || (isDirty() ? "Unsaved changes" : "Saved")}`;
  }
  drawOverlay();
}
