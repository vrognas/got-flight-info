import { writeFile } from 'node:fs/promises';
import { addDays, swedishDay, toList, withNight } from './flights.mjs';

const KEY = process.env.SWEDAVIA_KEY;
if (!KEY) throw new Error('SWEDAVIA_KEY is missing');

async function get(kind, day) {
  const res = await fetch(`https://api.swedavia.se/flightinfo/v2/GOT/${kind}/${day}`, {
    headers: { 'Ocp-Apim-Subscription-Key': KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(15e3),
  });
  if (!res.ok) throw new Error(`Swedavia answered ${res.status} for ${kind} ${day}`);
  return (await res.json()).flights;
}

// Swedavia's docs say days are UTC, but the data is sorted by Swedish day
const today = swedishDay(Date.now());
const dates = [-1, 0, 1].map(n => addDays(today, n));
const lists = await Promise.all(dates.map(async day => toList(...await Promise.all([get('arrivals', day), get('departures', day)]))));
const days = Object.fromEntries(dates.map((day, i) => [day, withNight(lists[i - 1] ?? [], lists[i], lists[i + 1] ?? [], day)]));

await writeFile(new URL('site/flights.json', import.meta.url), JSON.stringify({ updated: Date.now(), days }));
for (const day of dates) console.log(`${day}: ${days[day].length} flights`);
