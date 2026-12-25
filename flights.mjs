// Swedavia says all times are UTC; make sure they are read that way even without a trailing Z
const utc = s => (s ? Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(s) ? s : s + 'Z') : null);

function toRow(f, arriving) {
  const time = (arriving ? f.arrivalTime : f.departureTime) ?? {};
  const leg = f.flightLegIdentifier ?? {};
  return {
    arriving,
    callsign: leg.callsign || f.flightId || leg.aircraftRegistration || 'Unknown',
    airline: f.airlineOperator?.name ?? '',
    operator: f.airlineOperator?.icao ?? '',
    route: (arriving ? leg.departureAirportIcao : leg.arrivalAirportIcao) ?? '',
    registration: leg.aircraftRegistration ?? '',
    // "Landed 07:29" repeats the time already shown as ALDT
    status: (f.locationAndStatus?.flightLegStatusEnglish ?? '').replace(/^Landed \d\d:\d\d$/, 'Landed'),
    cancelled: f.locationAndStatus?.flightLegStatus === 'CAN',
    scheduled: utc(time.scheduledUtc),
    estimated: utc(time.estimatedUtc),
    actual: utc(time.actualUtc),
  };
}

const inSweden = (t, method, options) => new Date(t)[method]('sv-SE', { timeZone: 'Europe/Stockholm', ...options });
export const swedishDay = t => inSweden(t, 'toLocaleDateString'); // 2026-12-25
export const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

// A day's list also gets the flights around midnight: those from the day before that
// are expected or done after midnight, and those before 03:00 the night after
export const withNight = (before, flights, after, day) => [
  ...before.filter(f => !f.cancelled && swedishDay(f.actual ?? f.estimated ?? f.scheduled) === day),
  ...flights,
  ...after.filter(f => Number(inSweden(f.scheduled, 'toLocaleTimeString', { hour: '2-digit' })) < 3),
];

// Merges Swedavia's arrivals and departures into one list in scheduled order
export function toList(arrivals, departures) {
  const rows = (flights, arriving) => flights
    .filter(f => f.locationAndStatus?.flightLegStatus !== 'DEL')
    .map(f => toRow(f, arriving));
  return [...rows(arrivals, true), ...rows(departures, false)].sort((a, b) => a.scheduled - b.scheduled);
}
