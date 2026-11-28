---
lang: en
title: English
---

Automatic hyphenation breaks long words at the end of a line. Franklin Liang
designed the pattern-based algorithm for TeX in 1983, and typesetting software
still relies on it. This plugin inserts soft hyphens while the site is built;
the browser then chooses where each line ends and only displays a hyphen when
it actually needs one. Words in another language follow their own patterns, as
in the German <span lang="de">Silbentrennungsalgorithmus</span>. Inline code
such as `hyphens: manual` and addresses such as
https://github.com/rgglez/rehype-hyphenate remain untouched.
