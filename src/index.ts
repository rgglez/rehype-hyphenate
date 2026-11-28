import type { Element, ElementContent, Root, RootContent } from "hast";
import type { VFile } from "vfile";

export interface Options {
  /**
   * Language of the document, used where no ancestor element has a `lang`
   * attribute. A BCP 47 tag (`"es"`, `"en-GB"`) or a function of the file.
   * Without it, only elements inside a `lang` attribute are hyphenated.
   */
  lang?: string | ((file: VFile) => string | null | undefined);
  /** Words shorter than this are left alone. Default `6`. */
  minWordLength?: number;
  /** Inserted at each break point. Default U+00AD (soft hyphen). */
  hyphenChar?: string;
  /**
   * Words with fixed break points, per language tag: `{ en: ["ta-ble"] }`.
   * A tag also matches its primary subtag (`es` covers `es-MX`).
   */
  exceptions?: Record<string, string[]>;
  /** Elements skipped with their whole subtree. Replaces the default. */
  ignoreTags?: string[];
  /** Class names (exact string or RegExp) skipped with their subtree. */
  ignoreClassNames?: (string | RegExp)[];
}

// Headings are skipped because heading-id plugins derive `id` from their
// text, and a soft hyphen would end up inside the anchor.
export const defaultIgnoreTags = [
  "head",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "code",
  "pre",
  "kbd",
  "samp",
  "var",
  "script",
  "style",
  "template",
  "textarea",
  "svg",
  "math",
];

// KaTeX output and Expressive Code frames (file names, copy buttons).
export const defaultIgnoreClassNames: (string | RegExp)[] = [
  /^katex/,
  "expressive-code",
];

type Hyphenate = (text: string) => string;
type HyphenateSync = (
  text: string,
  options?: { hyphenChar?: string; minWordLength?: number; exceptions?: string[] }
) => string;

// Tags hyphen has patterns for, but that should not be hyphenated: its `zh`
// module is for pinyin, not for Chinese script.
const NO_HYPHENATION = new Set(["zh", "ja", "ko"]);

// Also guards the dynamic import below against a crafted `lang` value.
const TAG = /^[a-z]{2,3}(-[a-z0-9]{1,8})*$/;

// Pattern modules are loaded once per process, on first use.
const modules = new Map<string, Promise<HyphenateSync | null>>();

function loadModule(code: string): Promise<HyphenateSync | null> {
  let module = modules.get(code);
  if (!module) {
    // hyphen is CommonJS without an exports map: `index.js` must be explicit
    // and the functions live on the default export.
    module = import(`hyphen/${code}/index.js`).then(
      m => ((m.default ?? m) as { hyphenateSync: HyphenateSync }).hyphenateSync,
      () => null
    );
    modules.set(code, module);
  }
  return module;
}

async function findPatterns(tag: string): Promise<HyphenateSync | null> {
  if (!TAG.test(tag)) return null;
  const primary = tag.split("-")[0];
  if (NO_HYPHENATION.has(tag) || (NO_HYPHENATION.has(primary) && tag !== "zh-latn-pinyin"))
    return null;
  for (const code of tag === primary ? [tag] : [tag, primary]) {
    const hyphenateSync = await loadModule(code);
    if (hyphenateSync) return hyphenateSync;
  }
  return null;
}

// Words that contain "://", "@" or start with "www." stay intact: a soft
// hyphen inside a URL or an e-mail address would travel with a copy.
const UNBREAKABLE = /(\S*(?::\/\/|@)\S*|www\.\S+)/;

function hyphenateText(value: string, hyphenate: Hyphenate): string {
  return value
    .split(UNBREAKABLE)
    .map((part, i) => (i % 2 ? part : hyphenate(part)))
    .join("");
}

function classNames(node: Element): string[] {
  const value = node.properties.className;
  return Array.isArray(value) ? value.map(String) : [];
}

export default function rehypeHyphenate(options: Options = {}) {
  const ignoreTags = new Set(options.ignoreTags ?? defaultIgnoreTags);
  const ignoreClassNames = options.ignoreClassNames ?? defaultIgnoreClassNames;
  const minWordLength = options.minWordLength ?? 6;
  const hyphenChar = options.hyphenChar ?? "\u00AD";

  const ignored = (node: Element) =>
    ignoreTags.has(node.tagName) ||
    node.properties.dataNohyphenate !== undefined ||
    classNames(node).some(name =>
      ignoreClassNames.some(rule =>
        typeof rule === "string" ? rule === name : rule.test(name)
      )
    );

  const exceptionsFor = (tag: string) => {
    const lists = options.exceptions ?? {};
    for (const [key, words] of Object.entries(lists)) {
      const k = key.toLowerCase();
      if (k === tag || k === tag.split("-")[0]) return words;
    }
    return undefined;
  };

  return async function transformer(tree: Root, file: VFile) {
    const docLang =
      typeof options.lang === "function" ? options.lang(file) : options.lang;

    // First pass: every language the tree needs, so the patterns load
    // concurrently and the second pass stays synchronous.
    const tags = new Set<string>();
    if (docLang) tags.add(docLang.toLowerCase());
    const collect = (node: Root | RootContent) => {
      if (node.type === "element" && typeof node.properties.lang === "string")
        tags.add(node.properties.lang.toLowerCase());
      if ("children" in node) node.children.forEach(collect);
    };
    collect(tree);

    const hyphenators = new Map<string, Hyphenate | null>();
    await Promise.all(
      [...tags].map(async tag => {
        const hyphenateSync = await findPatterns(tag);
        const settings = { hyphenChar, minWordLength, exceptions: exceptionsFor(tag) };
        hyphenators.set(tag, hyphenateSync && (text => hyphenateSync(text, settings)));
      })
    );

    const walk = (node: Root | ElementContent | RootContent, hyphenate: Hyphenate | null) => {
      if (node.type === "text") {
        if (hyphenate) node.value = hyphenateText(node.value, hyphenate);
        return;
      }
      if (node.type === "element") {
        if (ignored(node)) return;
        const lang = node.properties.lang;
        // `lang=""` means "unknown language": not hyphenated.
        if (typeof lang === "string") hyphenate = hyphenators.get(lang.toLowerCase()) ?? null;
      }
      // Also descends into nodes outside hast, such as MDX JSX elements.
      if ("children" in node) for (const child of node.children) walk(child, hyphenate);
    };
    walk(tree, docLang ? (hyphenators.get(docLang.toLowerCase()) ?? null) : null);
  };
}
