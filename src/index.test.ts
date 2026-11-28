import { test } from "node:test";
import assert from "node:assert/strict";
import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeStringify from "rehype-stringify";
import { VFile } from "vfile";
import rehypeHyphenate, { type Options } from "./index.ts";

// Soft hyphens are invisible: show them as "·" to compare.
async function run(html: string, options?: Options, path?: string) {
  const file = await unified()
    .use(rehypeParse, { fragment: true })
    .use(rehypeHyphenate, options)
    .use(rehypeStringify)
    .process(new VFile({ path, value: html }));
  return String(file).replaceAll("\u00AD", "·");
}

test("hyphenates with the document language", async () => {
  assert.equal(
    await run("<p>El algoritmo funciona correctamente.</p>", { lang: "es" }),
    "<p>El al·go·rit·mo fun·cio·na co·rrec·ta·men·te.</p>"
  );
});

test("leaves the tree alone without a language", async () => {
  const html = "<p>El algoritmo funciona correctamente.</p>";
  assert.equal(await run(html), html);
});

test("follows lang attributes, nearest ancestor first", async () => {
  const out = await run(
    '<div lang="es"><p>separación <span lang="de">Silbentrennung</span></p>' +
      '<p lang="">separación</p></div>'
  );
  assert.equal(
    out,
    '<div lang="es"><p>se·pa·ra·ción <span lang="de">Sil·ben·tren·nung</span></p>' +
      '<p lang="">separación</p></div>'
  );
});

test("falls back to the primary subtag and ignores case", async () => {
  assert.equal(
    await run("<p>correctamente</p>", { lang: "es-MX" }),
    "<p>co·rrec·ta·men·te</p>"
  );
  assert.equal(
    await run('<p lang="DE-1996">Silbentrennung</p>'),
    '<p lang="DE-1996">Sil·ben·tren·nung</p>'
  );
});

test("skips unknown, CJK and malformed tags", async () => {
  for (const lang of ["xx", "zh", "ja-JP", "../../etc", "es/../../x"]) {
    const html = `<p lang="${lang}">correctamente zhongguoren</p>`;
    assert.equal(await run(html), html);
  }
});

test("skips headings, code, ignored classes and data-nohyphenate", async () => {
  const html =
    "<h2>Separación silábica</h2><pre><code>separacion()</code></pre>" +
    '<span class="katex">separación</span>' +
    '<figure class="expressive-code">separación</figure>' +
    "<p data-nohyphenate=\"\">separación</p>";
  assert.equal(await run(html, { lang: "es" }), html);
});

test("custom ignore lists replace the defaults", async () => {
  assert.equal(
    await run('<h2>separación</h2><p class="raw">separación</p>', {
      lang: "es",
      ignoreTags: [],
      ignoreClassNames: [/^ra/],
    }),
    '<h2>se·pa·ra·ción</h2><p class="raw">separación</p>'
  );
});

test("keeps URLs and e-mail addresses intact", async () => {
  assert.equal(
    await run(
      "<p>Visita https://ejemplo.com/separacion o www.separacion.org, escribe a contacto@separacion.mx inmediatamente</p>",
      { lang: "es" }
    ),
    "<p>Vi·si·ta https://ejemplo.com/separacion o www.separacion.org, es·cri·be a contacto@separacion.mx in·me·dia·ta·men·te</p>"
  );
});

test("passes minWordLength, hyphenChar and exceptions to hyphen", async () => {
  assert.equal(
    await run("<p>table hyphenation</p>", {
      lang: "en",
      minWordLength: 4,
      hyphenChar: "|",
      exceptions: { en: ["ta-ble"] },
    }),
    "<p>ta|ble hy|phen|ation</p>"
  );
});

test("lang can be a function of the file", async () => {
  const lang = (file: VFile) => file.path.match(/\/(es|fr)\//)?.[1];
  assert.equal(
    await run("<p>caractéristique</p>", { lang }, "/blog/fr/post.html"),
    "<p>ca·rac·té·ris·tique</p>"
  );
});
