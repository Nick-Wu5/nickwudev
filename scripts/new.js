// Scaffolds a content file and/or sticker. Run `npm run new` for usage.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
import { basename, extname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readStickers, writeStickers } from "./stickerFile.js";

const USAGE = `Usage: npm run new -- <work|project|me> <id> [options]

  --sticker <image>    Sticker for the laptop lid
  --name <text>        Company or project name
  --title <text>       Role or tagline
  --logo <image>       Defaults to the sticker
  --thumbnail <image>  Defaults to the logo
  --image <image>      Body image, repeatable

Examples:
  npm run new -- project parkr --name "Parkr" --sticker ~/Desktop/parkr.png
  npm run new -- me hiking --sticker ~/Desktop/boot.png

If the content file already exists, only the sticker is added.`;

function fail(text) {
  console.error(text);
  process.exit(1);
}

const root = resolve(import.meta.dirname, "..");
const inRoot = (path) => resolve(root, path);

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      sticker: { type: "string" },
      name: { type: "string" },
      title: { type: "string" },
      logo: { type: "string" },
      thumbnail: { type: "string" },
      image: { type: "string", multiple: true, default: [] },
    },
  });
} catch (error) {
  fail(`${error.message}\n\n${USAGE}`);
}
const { values: options, positionals } = parsed;
const [kind, id] = positionals;
const contentId = { work: "work", project: "projects", me: "me" }[kind];

if (!contentId || !id || positionals.length > 2) fail(USAGE);
if (!/^[a-z][a-zA-Z0-9]*$/.test(id)) {
  fail(`"${id}" won't work as an id. Use letters and numbers, like "priceisright".`);
}

// -- Plan everything first, so a mistake never leaves half an entry behind --

const contentFile = `src/content/${contentId}/${id}.js`;
const needsContent = kind !== "me" && !existsSync(inRoot(contentFile));
const stickers = readStickers();

if (options.sticker && stickers.some((s) => s.cardId === id)) {
  fail(`There is already a sticker for "${id}".`);
}
if (!needsContent && !options.sticker) {
  fail(kind === "me" ? "Pass --sticker <image>." : `${contentFile} already exists.`);
}
if (needsContent && !options.sticker && !options.logo) {
  fail("Pass --sticker or --logo so the page has a logo.");
}

const jobs = [];
function addImage(source, folder, name) {
  // npm runs scripts from the project root; resolve from where you typed it
  const from = resolve(process.env.INIT_CWD ?? process.cwd(), source);
  if (!existsSync(from)) fail(`Can't find ${from}`);
  const extension = extname(from).toLowerCase();
  if (![".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(extension)) {
    fail(`${basename(from)}: use a png, jpg, webp or gif.`);
  }
  const keep = extension === ".gif" || extension === ".webp";
  const file = `${name}${keep ? extension : ".webp"}`;
  const to = inRoot(`${folder}/${file}`);
  if (existsSync(to)) fail(`${folder}/${file} already exists.`);
  jobs.push({ from, to, keep });
  return file;
}

if (options.sticker) {
  const file = addImage(options.sticker, "public/macbook/stickers", `${id}Sticker`);
  stickers.push({
    path: `/macbook/stickers/${file}`,
    contentId,
    cardId: id,
    x: 0,
    y: 0.108, // middle of the lid, ready to drag
    width: 0.05,
    rotation: 0,
  });
}

let content;
if (needsContent) {
  const text = JSON.stringify;
  const name = options.name ?? id;
  const imports = [];
  const importImage = (variable, folder, source) => {
    const file = addImage(source, `src/assets/${folder}`, variable);
    imports.push(`import ${variable} from "../../assets/${folder}/${file}";`);
    return { variable, file };
  };

  const logo = importImage(`${id}Logo`, "logos", options.logo ?? options.sticker);
  const thumbnail = options.thumbnail
    ? importImage(`${id}Thumbnail`, "thumbnails", options.thumbnail)
    : logo;
  const media = options.image.map((source, i) => {
    const { variable, file } = importImage(`${id}Image${i + 1}`, "content", source);
    return `
    {
      type: "media",
      src: ${variable},
      alt: "TODO: describe this image",
      caption: "",
      kind: "${file.endsWith(".gif") ? "gif" : "image"}",
    },`;
  });
  const today = new Date().toISOString().slice(0, 10);

  content = `${imports.join("\n")}

/** @type {import("../../types/types.js").Entry} */
const entry = {
  id: ${text(id)},
  kind: ${text(kind)},
  thumbnail: {
    thumbnailSource: ${thumbnail.variable},
    thumbnailAlt: ${text(`${name} thumbnail`)},
  },
  org: {
    name: ${text(name)},
    logoSrc: ${logo.variable},
    logoAlt: ${text(`${name} logo`)},
  },
  title: ${text(options.title ?? "TODO: title")},
  startDate: new Date("${today}"),
  endDate: new Date("${today}"),
  tags: ["TODO"],
  body: [
    {
      type: "paragraph",
      text: "TODO: write about it",
    },${media.join("")}
  ],
};

export default entry;
`;
}

if (jobs.some((job) => !job.keep)) {
  try {
    execFileSync("cwebp", ["-version"], { stdio: "ignore" });
  } catch {
    fail("Converting images needs cwebp: brew install webp (or pass .webp files).");
  }
}

// -- Write --

for (const { from, to, keep } of jobs) {
  if (keep) copyFileSync(from, to);
  else {
    const resize = ["-resize", "1600", "0", "-resize_mode", "down_only"];
    execFileSync("cwebp", ["-quiet", "-q", "85", ...resize, from, "-o", to]);
  }
  console.log(`Added ${to.slice(root.length + 1)}`);
}
if (content) {
  writeFileSync(inRoot(contentFile), content);
  console.log(`Added ${contentFile} (search it for TODO)`);
}
if (options.sticker) {
  writeStickers(stickers);
  console.log("Sticker is in the middle of the lid. Place it: npm run stickers");
}
