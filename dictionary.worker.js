// Parse and validate away from the UI. Small messages keep structured cloning bounded.
import { catalog } from './catalog.js';
try {
  const response = await fetch('./data.json', { priority: 'low' });
  if (!response.ok) throw Error('Library unavailable');
  const data = await response.json();
  catalog(data);
  for (let i = 0; i < data.length; i += 400)
    self.postMessage(data.slice(i, i + 400));
  self.postMessage(null);
} catch (e) {
  self.postMessage({ error: e.message });
}
