import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";
import vituum from "vituum";
import nunjucks from "@vituum/vite-plugin-nunjucks";
import { visualizer } from "rollup-plugin-visualizer";
import viteCompression from "vite-plugin-compression";
import webfontDownload from "vite-plugin-webfont-dl";
import VitePluginSvgSpritemap from "@spiriit/vite-plugin-svg-spritemap";
import { formatNumber, formatPrice } from "./src/assets/js/format.js";

const IMAGE_EXTS = ["png", "jpg", "jpeg", "gif", "avif", "webp"];
const FONT_EXTS = ["eot", "ttf", "otf", "woff2", "woff"];

export default defineConfig(({ mode }) => {
  // Переключатель сжатия через mode/env:
  // - обычный `vp build` (mode=production): сжатие JS/CSS + gzip включены;
  // - `vp build --mode unminified` или `NO_MINIFY=1` / `MINIFY=false`: сборка без минификации и .gz
  //   (удобно при передаче ассетов в CMS с собственным минификатором, например MODX MinifyX).
  const isProdLike = mode === "production" || mode === "unminified";
  const shouldMinify =
    mode === "production" &&
    process.env.NO_MINIFY !== "1" &&
    process.env.MINIFY !== "false" &&
    process.env.MINIFY !== "0";

  return {
  fmt: {
    ignorePatterns: ["dist/**"],
    lineWidth: 100,
    indentWidth: 2,
    indentStyle: "space",
    quoteStyle: "single",
    overrides: [
      {
        files: ["**/*.scss", "**/*.css"],
        options: {
          lineWidth: 60,
        },
      },
    ],
  },

  lint: {
    ignorePatterns: ["dist/**"],
    env: {
      browser: true,
      node: true,
    },
    rules: {
      "no-unused-vars": "error",
      "no-undef": "error",
    },
  },

  plugins: [
    {
      name: "patch-lenis-delta-multiplier",
      enforce: "pre",
      transform(code, id) {
        if (!id.replace(/\\/g, "/").includes("/lenis/")) return null;
        if (!code.includes("function getDeltaMultiplier(deltaMode, size)")) return null;
        const next = code.replace(
          /function getDeltaMultiplier\(deltaMode, size\) \{\s*if \(deltaMode === 1\) return LINE_HEIGHT;\s*if \(deltaMode === 2\) return size;\s*return 1;\s*\}/,
          "const getDeltaMultiplier = (deltaMode, size) =>\n\tdeltaMode === 1 ? LINE_HEIGHT : deltaMode === 2 ? size : 1;",
        );
        if (next === code) return null;
        return { code: next, map: null };
      },
    },

    isProdLike ? webfontDownload() : null,

    isProdLike
      ? visualizer({
          open: false,
          template: "treemap",
          gzipSize: true,
          brotliSize: false,
        })
      : null,

    shouldMinify ? viteCompression() : null,

    vituum({
      //watch: ["src/**/*.njk"],
      pages: {
        index: "src/pages/index.njk",
      },
    } as any),

    nunjucks({
      root: "./src",
      globals: {
        currentYear: new Date().getFullYear(),
      },
      // Тот же вывод чисел, что в JS: 2220 -> "2220", 15640 -> "15 640" (U+202F).
      filters: {
        num: (value: number | string) => formatNumber(value),
        rub: (value: number | string) => formatPrice(value),
      },
    }),

    VitePluginSvgSpritemap("./src/icons/*.svg", {
      prefix: "",
      styles: false,
      route: {
        url: "/assets/svg/spritemap.svg",
        name: "Sprite icons",
      },
      output: {
        filename: "/svg/spritemap.svg",
        name: "spritemap",
        view: true,
        use: true,
      },
    }),
  ],

  server: {
    open: true,
    cors: true,
    host: true,
  },

  dev: {
    sourcemap: { css: false },
  },

  css: {
    preprocessorOptions: {
      scss: {
        api: "modern-compiler",
        silenceDeprecations: ["color-functions", "global-builtin", "import", "if-function"],
      },
    },
  },

  build: {
    // Absolute outDir keeps vite-plugin-compression's Windows log paths relative.
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    cssCodeSplit: false,
    sourcemap: false,
    assetsInlineLimit: 0,

    rollupOptions: {
      output: {
        entryFileNames: "assets/js/[name].js",
        chunkFileNames: "assets/js/[name].js",

        assetFileNames: (assetInfo: any) => {
          const name: string = assetInfo.name ?? "asset.bin";
          const ext = name.split(".").pop() ?? "bin";

          if (IMAGE_EXTS.includes(ext)) return "assets/img/[name].[ext]";
          if (ext === "svg") return "assets/svg/[name].[ext]";
          if (["css", "scss"].includes(ext)) return "assets/css/[name].[ext]";
          if (FONT_EXTS.includes(ext)) return "assets/fonts/[name].[ext]";

          return "assets/[ext]/[name].[ext]";
        },
      },
    },

    minify: shouldMinify,
    cssMinify: shouldMinify,
  },
  };
});
