# Rippleshe Design System

> **水边纸页 · Herbarium & Press** — Grounded in the typography, color palette, and editorial restraint of *美与浪漫集*.

## 1. Visual Principles

1. **Frame vs. Column:** Botanical and water motifs belong exclusively to the editorial frame (masthead mark, section dividers, page colophon), never competing behind reading prose.
2. **Rules Over Cards:** Structure is built with `1px` ink rules, generous spacing contrast, and typographic hierarchy rather than stacked shadow cards, fake badges, or arbitrary `01 / 02 / 03` numerals.
3. **12px Legibility Floor:** No information-bearing text, metadata, or label goes below `12px` (`0.75rem`).
4. **Dual Physical Scenes:**
   - **纸间 (`paper`):** `#F4EFE2` warm cream paper, `#262925` deep ink, `#4C7776` river teal accent, `#955A46` zhusha seal (used sparingly).
   - **夜水 (`night`):** `#142531` nightblue ground (derived from *美与浪漫集* cover), `#EFEAD9` soft cream ink, `#7EB7B4` lifted river accent, `#D68D77` night zhusha.

## 2. Typography

- **Prose & Headings (`--font-serif`):** `'EB Garamond', 'LXGW NeoZhiSong', 'Songti SC', STSong, serif`
- **Poetry, Lyrics & Epigraphs (`--font-kai`):** `'EB Garamond', 'LXGW WenKai', 'Kaiti SC', STKaiti, serif`
- **UI Controls & Metadata (`--font-sans`):** system UI sans stack
- **Code & Technical Tokens (`--font-mono`):** system monospace stack
- **Measure:** `42rem` for essays/letters; `32rem` centered for poetry/lyrics/dedications.

## 3. Single Source of Truth

All site identity, navigation, profile/now/uses/resume content, and GitHub configuration live in `src/data/site.json` (validated in `src/lib/site.ts`), never hardcoded inside `.astro` templates.
