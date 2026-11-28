import { defineConfig } from "astro/config";
import rehypeHyphenate from "@rgglez/rehype-hyphenate";

// GitHub Pages serves the project at https://rgglez.github.io/rehype-hyphenate/
export default defineConfig({
  site: "https://rgglez.github.io",
  base: "/rehype-hyphenate",
  markdown: {
    rehypePlugins: [
      // Each text in src/texts/ declares its language in the frontmatter.
      [rehypeHyphenate, { lang: file => file.data.astro?.frontmatter?.lang }],
    ],
  },
});
