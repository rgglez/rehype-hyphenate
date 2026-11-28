# Astro example

Static Astro site using `@rgglez/rehype-hyphenate` from the parent
directory. Four Markdown texts (`src/texts/`) declare their language in the
frontmatter; the plugin reads it from `astro.config.mjs`. The English text
also contains a German word inside `<span lang="de">`, hyphenated with the
German patterns.

```bash
# in the repository root: the package exports dist/
npm install && npm run build

cd example
npm install
npm run dev
```

## Open locally

The site always uses the `/rehype-hyphenate/` base path from
`astro.config.mjs`, the same one GitHub Pages uses, so add it to the URL:

| Command | URL |
| :------ | :-- |
| `npm run dev` | <http://localhost:4321/rehype-hyphenate/> |
| `npm run build && npm run preview` | <http://localhost:4321/rehype-hyphenate/> |

`http://localhost:4321/` without the path returns 404.

## Deploy to GitHub Pages

The workflow in `.github/workflows/pages.yml` builds the library and this
example, then publishes `example/dist` on every push to `main`.

1. Push the repository to GitHub.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**. Without
   this, the deploy job fails with `Failed to create deployment (status: 404)`.
3. In a fork, change `site` and `base` in `astro.config.mjs` to your own
   GitHub Pages URL and repository name.

## What it shows

Each text is a justified column. The controls change only CSS and the page
DOM; the soft hyphens are already in the HTML.

- **Soft hyphens** switches between `hyphens: manual` and `hyphens: none`, to
  compare the same text with and without hyphenation.
- **`text-wrap: pretty`** switches the browser's paragraph-level line
  balancing.
- **Show break points** marks every soft hyphen with a red dot.
- **Column width** narrows or widens the columns to see the lines reflow.

Astro 7 renders Markdown with Sätteri by default, so the example depends on
`@astrojs/markdown-remark` to run `markdown.rehypePlugins`.
