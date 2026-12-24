# SetupViz

Plan your desk setup in 3D before you buy. Live at [setupviz.com](https://setupviz.com).

| Folder | What it is |
| --- | --- |
| [`web/`](web/) | The website, deployed as a Cloudflare Worker. |
| [`api/`](api/) | Python backend: fit rules that decide whether gear fits you, later the API the site calls. |

## Run the API tests

```bash
cd api
python3 -m unittest discover tests -v
```

## How `web/` is laid out

| Folder | What it holds |
| --- | --- |
| `pages/` | The hand-written pages, served at `/<name>` (`index.html` is `/home`). Each marks where its script goes with `<script data-page-script></script>`. |
| `styles/` | Stylesheets, served at the root (`/sv.css`, `/questions.css`). |
| `public/` | Images, favicons, `fonts/`, `robots.txt` and `sitemap.xml`, served at the same path. |
| `src/` | Shared code as ES modules, bundled for the pages and the Worker (below). |
| `worker/` | The Worker's own code: routing and headers (`router.js`), short links and the gallery (`setups.js`), Amazon prices (`prices.js`). |
| `scripts/` | Build, deployment, tests and browser checks. The build generates the gear, fit, comparison and gallery pages. Edit the comparison pairs and advice in `scripts/guide-data.mjs`. |

The build serves every file in `pages/`, `styles/` and `public/` without a hand-kept list, so adding an image is just adding the file.

### Shared code (`web/src/`)

Imports run one way: data, then rules, then layout and picks, then browser code.

| Module | What it holds |
| --- | --- |
| `catalog/monitors.js`, `keyboards.js`, `pads.js`, `mice.js` | The products, one per line. **Add or retire a product here.** |
| `catalog.js` | The catalog by category, and the ordered pick lists. |
| `examples.js`, `search.js` | The editable homepage layouts and the search terms shared by the catalog, fit guides and builder. |
| `desk.js` | Desk size limits, reading typed sizes, showing lengths. |
| `products.js` | Looking products up, and the words for categories and answers. |
| `affiliate.js`, `links.js` | Amazon tracking IDs, direct product and cart links, and the measurement-source note. |
| `geometry.js` | Rectangles, overhang and monitor stand outlines. |
| `fit.js` | Every fit rule: Fits, Tight or Won't fit. |
| `baseline.js` | The original recommender and layout, kept as the baseline the current rules are measured against. |
| `layout.js` | Where each piece goes on the desk. |
| `recommend.js`, `fix-swap.js` | Our picks for a person's answers and desk, and the one-swap fix. |
| `usage.js`, `share.js` | Desk area used, and share-link encoding. |
| `html.js`, `units.js`, `fit-words.js`, `product-text.js` | Escaping, lengths in the visitor's unit, the Fits/Tight/Won't fit colours and words, and product size lines. |
| `draw.js`, `client.js`, `setup-image.js`, `prices.js`, `setup-source.js` | Desk drawings, step counts, link copying, setup pictures, Amazon prices and the choice of layout to display. |
| `desk-model.js`, `desk-view.js`, `viewer/` | The layout snapshot, view switch and on-demand 3D renderer for examples, the builder and shared setups. |
| `shopping.js` | The shopping list shared by the homepage, builder and shared layouts. Checks fit and selects item or cart links for the chosen products. |
| `pages/browse.js`, `pages/gear.js` | Search, filter and sort controls and the shareable two-product comparison on `/gear`. |
| `api.js` | The `SV` and `SVImage` objects the pages use. |
| `entry-site.js`, `entry-desk.js`, `entry-prices.js` | Served as `/data.js`, `/desk-size.js` and `/prices.js`; they publish `window.SV`, `SVDesk`, `SVImage` and `SVPrices`. |
| `pages/builder.js`, `home.js`, `share.js`, `desk.js`, `questions.js` | Each page's script. `questions.js` serves the grip, hand and use pages. |

`scripts/bundle.mjs` turns an entry into one classic script without a third-party bundler. The Worker and the tests run the same site bundle. It accepts only plain named imports and `export function` / `export const`, and it fails the build on an import cycle. A page's script reads the modules `/data.js` (or `/desk-size.js`, `/prices.js`) already loaded instead of carrying a second copy.

The build uses esbuild separately to package Three.js and `src/viewer/` into `/desk-3d.js`. The Worker serves this versioned module from the same origin. The browser only requests it when someone selects **3D view** or follows a 3D link.

`scripts/assemble-page.mjs` turns a page into what the Worker serves: it inlines the shared styles, and either inlines the page's script (share, desk, the questions) or loads it after the first frame (home, builder). `pageScripts` there says which script each page runs and how.

## Build the site

```bash
cd web
npm install
npm run build
```
