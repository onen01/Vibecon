/** In-memory cache so each JSON file is fetched only once per session */
const cache = {};

export async function loadData(name) {
  if (cache[name]) return cache[name];
  const res = await fetch(`/data/${name}.json`);
  if (!res.ok) throw new Error(`Failed to load ${name}.json: ${res.status}`);
  cache[name] = await res.json();
  return cache[name];
}
