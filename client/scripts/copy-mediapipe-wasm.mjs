import { cp, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const origen = path.join(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const destino = path.join(root, 'client/public/mediapipe/wasm');

await mkdir(destino, { recursive: true });
await cp(origen, destino, { recursive: true, force: true });
