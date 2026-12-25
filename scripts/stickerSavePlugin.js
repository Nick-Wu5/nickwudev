import { readFileSync } from "node:fs";
import { STICKER_FILE, formatStickers, writeStickers } from "./stickerFile.js";

/** Dev server only: lets the sticker editor save to stickers.json. */
export function stickerSavePlugin() {
  let lastSaved;

  return {
    name: "sticker-save",
    apply: "serve",

    configureServer(server) {
      server.middlewares.use("/__stickers", async (req, res) => {
        // Requiring JSON stops other websites from posting here unnoticed
        if (
          req.method !== "POST" ||
          req.headers["content-type"] !== "application/json"
        ) {
          res.statusCode = 405;
          return res.end();
        }
        try {
          let body = "";
          for await (const chunk of req) body += chunk;
          const stickers = JSON.parse(body);
          lastSaved = formatStickers(stickers);
          writeStickers(stickers);
          res.end("ok");
        } catch (error) {
          res.statusCode = 400;
          res.end(String(error));
        }
      });
    },

    // The editor already shows what it just saved, so skip the page reload
    hotUpdate({ file }) {
      if (file === STICKER_FILE && readFileSync(file, "utf8") === lastSaved) {
        return [];
      }
    },
  };
}
