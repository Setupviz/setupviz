# SetupViz web
SetupViz draws your desk and gear to scale so you can check the fit before buying.

## Local preview

Run `npm run preview` from this directory with Node.js 22.13 or newer, then open
[SetupViz on your computer](http://127.0.0.1:8787/home). Set `PORT` to use another port.
The preview builds the Worker and uses an empty in-memory gallery. Publishing, voting
and creating short links stay local. Restart the preview to rebuild the site and
clear the gallery. Your browser keeps its own saved desk across restarts.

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
