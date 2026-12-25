// vite.config.js
import { resolve } from "path";
import { stickerSavePlugin } from "./scripts/stickerSavePlugin.js";

export default {
  plugins: [stickerSavePlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        subpage: resolve(__dirname, "src/content/subpage.html"),
      },
    },
  },
};
