// The large files are gzipped in a release (app/pak.py): the page on the internet may hold 256 MB and a phone has less to fetch. The working folder has them as they are. Seen from the first two bytes, so both work everywhere.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const unzip = async b => { const h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
// Every loader of models in the game, once, whichever file asks first
const P = GLTFLoader.prototype, parse = P.parse;
P.parse = function (data, path, ok, no) { const h = data instanceof ArrayBuffer && data.byteLength > 2 ? new Uint8Array(data, 0, 2) : null; if (h && h[0] === 0x1f && h[1] === 0x8b) unzip(data).then(b => parse.call(this, b, path, ok, no)).catch(e => { if (no) no(e); else console.error(e); }); else parse.call(this, data, path, ok, no); };
export { GLTFLoader };
