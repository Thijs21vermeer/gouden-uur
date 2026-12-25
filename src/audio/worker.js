// Makes sounds away from the main thread: says hello, gets a list of jobs, and posts each finished buffer.
import { render } from './bank.js';
self.onmessage = ({ data }) => {
  for (const job of data) { const channels = render(job); self.postMessage({ name: job.name, index: job.index, channels }, channels.map((c) => c.buffer)); }
  self.postMessage({ done: true }); self.close();
};
self.postMessage({ hello: true });
