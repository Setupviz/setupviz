# SetupViz web
SetupViz draws your desk and gear to scale so you can check the fit before buying.

## Local preview

With Node.js 22.13 or newer, run `npm ci` and `npm run preview` from this directory. Open
[SetupViz on your computer](http://127.0.0.1:8787/home). Set `PORT` to use another port.
The preview builds the Worker and uses an empty in-memory gallery. Publishing, voting
and creating short links stay local. Restart the preview to rebuild the site and
clear the gallery. Your browser keeps its own saved desk across restarts.

## Preview a setup in 3D

Choose **3D view** on the homepage demo, the builder or a shared setup. Drag to orbit, use the zoom controls or pinch, and switch back to **Top view** to move gear. With the preview focused, use the arrow keys to rotate, `+` and `-` to zoom, and `Home` to reset. You can also expand the preview or save a PNG.

The viewer uses the plan’s exact desktop dimensions, product footprints and positions. It reuses the same fit checks. The shapes, heights and finishes are illustrative. The 3D view requires WebGL 2. The plan stays usable if the renderer cannot load.

Open `/builder#3d` to start in 3D. Links copied from the 3D view carry the layout and finish, for example `#3d-walnut`. Camera movements stay local.

Run `node --test scripts/tests/desk-model.test.mjs` to check catalog geometry and `PLAYWRIGHT_CHANNEL=chromium node scripts/verify/viewer.mjs` to test the viewer with Playwright Chromium installed.

## Worker

Build the module from the files in this folder. This writes `dist/worker.js`, which is gitignored:

```bash
node scripts/build-worker.mjs
```

Check the upload without sending it:

```bash
node scripts/deploy-worker.mjs --dry-run
node scripts/deploy-worker.mjs --dry-run --preview
```

Deploy requires `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. `CLOUDFLARE_SCRIPT_NAME` defaults to `setupviz`. `--preview` deploys `CLOUDFLARE_PREVIEW_SCRIPT_NAME`, or `<script-name>-preview` when that variable is unset:

```bash
node scripts/deploy-worker.mjs
node scripts/deploy-worker.mjs --preview
```
