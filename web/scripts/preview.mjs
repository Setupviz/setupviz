import { localDatabase } from './local-db.mjs';
import { buildWorker, serveWorker } from './verify/serve.mjs';

const port = Number(process.env.PORT || 8787);
await buildWorker();
const server = await serveWorker(port, { DB: localDatabase() });
console.log(`Preview SetupViz at http://127.0.0.1:${server.address().port}/home`);
console.log('Gallery entries and short links are local and reset when you stop the preview.');
