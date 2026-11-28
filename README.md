# rehype-hyphenate

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

**`rehype-hyphenate`** is a [rehype](https://github.com/rehypejs/rehype) plugin that inserts soft hyphens
(U+00AD) into the text at build time, using the TeX hyphenation patterns
([Franklin Liang's algorithm](https://www.tug.org/docs/liang/liang-thesis.pdf)) from [hyphen](https://github.com/ytiurin/hyphen).
The patterns follow each element's `lang` attribute, so a German word inside
a Spanish paragraph is hyphenated as German.

The plugin only marks where a word may break. The browser still decides where
each line ends and shows a hyphen only at a line break, so the result stays
responsive. Nothing runs on the client.

## Install

```bash
npm install @rgglez/rehype-hyphenate
```

## Usage

### unified

```js
import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeStringify from "rehype-stringify";
import rehypeHyphenate from "@rgglez/rehype-hyphenate";

const html = await unified()
  .use(rehypeParse, { fragment: true })
  .use(rehypeHyphenate, { lang: "es" })
  .use(rehypeStringify)
  .process("<p>La separación silábica funciona correctamente.</p>");
// <p>La se·pa·ra·ción si·lá·bi·ca fun·cio·na co·rrec·ta·men·te.</p>
// (· stands for the invisible U+00AD)
```

### Astro

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import rehypeHyphenate from "@rgglez/rehype-hyphenate";

export default defineConfig({
  markdown: {
    rehypePlugins: [
      // Language from each file's frontmatter (`lang: es`).
      [rehypeHyphenate, { lang: file => file.data.astro?.frontmatter?.lang }],
    ],
  },
});
```

`lang` can also come from the file path, for example
`file => file.path?.match(/\/(es|en|fr)\//)?.[1]` for content stored in
language folders.

- **MDX**: `mdx({ extendMarkdownConfig: true })` (the default) applies the
  same plugins to `.mdx` files.
- **Astro 7**: Markdown uses Sätteri by default, and `markdown.rehypePlugins`
  needs the unified processor. Install it with
  `npm install @astrojs/markdown-remark`. Astro 6 and earlier include it.

### CSS

Soft hyphens work with the default `hyphens: manual`. Justified text with
`text-wrap: pretty` gets the closest result to TeX that browsers offer today:

```css
article p,
article li {
  text-align: justify;
  hyphens: manual;
  text-wrap: pretty;
}
```

`hyphens: none` disables the soft hyphens. `hyphens: auto` adds the browser's
own hyphenation on top of them.

## Options

| Option | Default | Description |
| :----- | :------ | :---------- |
| `lang` | none | Document language: a BCP 47 tag or `(file) => tag`. Without it, only text inside a `lang` attribute is hyphenated |
| `minWordLength` | `6` | Shorter words are left alone |
| `hyphenChar` | U+00AD | Inserted at each break point (soft hyphen) |
| `exceptions` | none | Fixed break points per language: `{ en: ["ta-ble"] }` |
| `ignoreTags` | see below | Elements skipped with their subtree. Replaces the default |
| `ignoreClassNames` | `[/^katex/, "expressive-code"]` | Class names (string or RegExp) skipped with their subtree |

`defaultIgnoreTags` and `defaultIgnoreClassNames` are exported, so you can
extend them:

```js
import rehypeHyphenate, { defaultIgnoreTags } from "@rgglez/rehype-hyphenate";

[rehypeHyphenate, { lang: "en", ignoreTags: [...defaultIgnoreTags, "figcaption"] }];
```

## Languages

The nearest `lang` attribute wins; the `lang` option is the fallback for text
with no `lang` ancestor. A tag tries its exact `hyphen` module first and then
its primary subtag: `es-MX` uses `es`, `de-1996` uses `de-1996`. Patterns load
on first use, once per process.

These are left unhyphenated:

- Tags without patterns in `hyphen`, and `lang=""` (unknown language).
- Chinese, Japanese and Korean (`zh`, `ja`, `ko`). The `zh` module in `hyphen`
  is for pinyin; ask for it explicitly with `zh-Latn-pinyin`.
- Malformed tags. The tag becomes part of an import path, so only
  `[a-z]{2,3}(-[a-z0-9]{1,8})*` is accepted.

## What is skipped

- Headings (`h1`–`h6`). Heading-id plugins derive the `id` from the heading
  text, and a soft hyphen would end up inside the anchor.
- Code and preformatted text (`code`, `pre`, `kbd`, `samp`, `var`), `head`,
  `script`, `style`, `template`, `textarea`, `svg` and `math`.
- KaTeX output and Expressive Code frames.
- Any element with a `data-nohyphenate` attribute.
- Words that contain `://` or `@`, or start with `www.`. A soft hyphen in a URL
  or an e-mail address would be copied with it.

## Search engines and copy-paste

Static search indexes read the hyphenated HTML. With
[Pagefind](https://pagefind.app/) 1.5, searching for a word finds it even
though the index stores it with soft hyphens, and the result excerpts keep
them (they are invisible). Test other search engines before relying on them.

Most applications drop soft hyphens on paste. Some plain-text editors keep
them as an invisible character.

## Development

```bash
npm install
npm test
npm run build
```

## Release

The `Makefile` drives the release. It needs `node` (22.18 or later), a `git` remote
named `origin`, and an npm session with publish rights on the `@rgglez`
scope (`npm login`).

First release (the version in `package.json` is already `0.1.0`):

1. Create the repository `rgglez/rehype-hyphenate` on GitHub and push `main`.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**. The workflow
   in `.github/workflows/pages.yml` publishes the example on every push to
   `main`.
3. Tag the version and publish:

   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   make publish
   ```

Later releases:

```bash
make patch     # 0.1.0 → 0.1.1: commit, tag v0.1.1, push branch and tag
make publish   # npm test, then npm publish --access public
```

`make publish` runs the tests first, and npm runs `prepublishOnly` (`tsc`),
so `dist/` is always rebuilt before upload. `make tags` lists the existing
tags. `make patch` only bumps the patch number; for a minor or major release,
edit `version` in `package.json`, then commit, tag and push by hand.

## Live example

The plugin can be viewed live [here](https://rgglez.github.io/rehype-hyphenate/).

You can run it locally from the `example` directory.

## License

Copyright (c) 2026 Rodolfo González González.

Licensed under the [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
license. Read the [LICENSE](LICENSE) file.
