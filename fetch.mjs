import { writeFile } from 'node:fs/promises';
import { toList } from './flights.mjs';

const KEY = process.env.SWEDAVIA_KEY;
if (!KEY) throw new Error('SWEDAVIA_KEY is missing');

// Swedavia's days are UTC, so "today" runs 01:00-01:00 Swedish time (02:00-02:00 in summer)
const date = new Date().toISOString().slice(0, 10);

async function get(kind) {
  const res = await fetch(`https://api.swedavia.se/flightinfo/v2/GOT/${kind}/${date}`, {
    headers: { 'Ocp-Apim-Subscription-Key': KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(15e3),
  });
  if (!res.ok) throw new Error(`Swedavia answered ${res.status} for ${kind}`);
  return (await res.json()).flights;
}

const flights = toList(...await Promise.all([get('arrivals'), get('departures')]));
await writeFile(new URL('site/flights.json', import.meta.url), JSON.stringify({ updated: Date.now(), flights }));
console.log(`${flights.length} flights`);
