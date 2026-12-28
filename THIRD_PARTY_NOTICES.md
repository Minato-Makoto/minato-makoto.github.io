# Third-Party Notices & Reused Source Attribution

## 1. Aura Clash UI & Sakuga VFX (Shader, Spring & 2D Sakuga Primitives)
- **Repositories:**
  - https://github.com/finktheartist/aura-clash-ui
  - https://github.com/finktheartist/sakuga-vfx
- **Author:** Justin Finkelman
- **License:** MIT License (reproduced below)
- **Adapted & customized implementation:**
  - Stepped 3-band WebGL cel-fire perimeter shader (`AuraGL`), damped harmonic `Spring` integrator, and High-DPI Canvas2D anime impact primitives (`slash`, `bolt`, `sparks`, `glint`, `ring`) adapted and customized for the Arkshift × P3R palette and proportional HUD geometry in `assets/js/arkshift-fx.js` and `assets/js/scene-engine.js`.

```text
MIT License

Copyright (c) 2026 Justin Finkelman

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 2. Eleventy Base Blog (Template Patterns)
- **Repository:** https://github.com/11ty/eleventy-base-blog
- **Commit:** `ae47fc5ef40d8ebf53f0e185ee5f0e61e7e6e2d4`
- **Author:** Zach Leatherman (https://zachleat.com/)
- **License:** MIT License (reproduced below)
- **Referenced & customized templates:**
  - `content/tag-pages.njk` → adapted to `content/work-pages.njk` (paginates over `catalog.nodes` to emit `/work/<slug>/index.html`).
  - `content/sitemap.xml.njk` → adapted to `content/sitemap.xml.njk` (iterates only public canonical URLs and omits `lastmod` unless a verified date is supplied).

```text
MIT License

Copyright (c) 2019–2024 Zach Leatherman

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 3. Repository Internal Sources Reused
- **Commit `63464e5d83f38d79e6f41bb7bc6540bd7fa2ce4d` (`main`):**
  - `mobile.html` (L175–196 YouTube `watch?v=` / `embed/` and Google Drive `/view` / `/preview` URL patterns + `mailto:` / `tel:` contact link patterns adapted into `_data/catalog.json`, `_includes/layouts/portfolio.njk`, `assets/js/nodes-data.js`, and `assets/js/subhud-controller.js`).
  - `index.html` (L70–134 JSON-LD `Person`, `sameAs`, `VideoObject` / `MusicVideoObject` seed metadata).
  - Site-root hosting/verification files preserved verbatim in `public/`: `google96fbb76f00681fc4.html`, `.nojekyll`.
  - Non-published legacy reference archive kept in `legacy/` (excluded from `_site/` build): `mobile.html`, `blog/`.
- **Commits `3fe814a` & `144d66f` (`codex/portfolio-rebuild` demo checkpoints):**
  - Approved Arkshift × P3R × 2.5D HUD design system, project film stills (`assets/images/arkshift/`), and `2552×1320` calibrated Layout Studio coordinates adapted into the Eleventy production templates, stylesheets, and modular JS controllers.

## Barlow Condensed Black Italic

The intro and profile use the Latin and Vietnamese WOFF2 subsets from
`@fontsource/barlow-condensed` 6.0.1, distributed under the SIL Open Font
License 1.1. See [the bundled license](assets/fonts/barlow-condensed-LICENSE.txt).

## Social icons

The LinkedIn, Instagram, Facebook, YouTube, TikTok and GitHub icons from
[Font Awesome Free 6.7.2](https://fontawesome.com/) by Fonticons, Inc. are
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The original paths are packaged as SVG symbols in `assets/images/arkshift/socials.svg`.
