// Swedavia says all times are UTC; make sure they are read that way even without a trailing Z
const utc = s => (s ? Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(s) ? s : s + 'Z') : null);

function toRow(f, arriving) {
  const time = (arriving ? f.arrivalTime : f.departureTime) ?? {};
  const { gate, flightLegStatusEnglish } = f.locationAndStatus ?? {};
  const { callsign, aircraftRegistration } = f.flightLegIdentifier ?? {};
  const scheduled = utc(time.scheduledUtc);
  const actual = utc(time.actualUtc);
  return {
    arriving,
    id: f.flightId || callsign || aircraftRegistration || 'Unknown',
    airline: f.airlineOperator?.name ?? '',
    airport: (arriving ? f.departureAirportEnglish : f.arrivalAirportEnglish) ?? '',
    registration: aircraftRegistration ?? '',
    gate: gate ?? '',
    status: flightLegStatusEnglish ?? '',
    scheduled,
    latest: actual ?? utc(time.estimatedUtc) ?? scheduled,
    done: actual != null,
  };
}

// Merges Swedavia's arrivals and departures into one list in time order
export function toList(arrivals, departures) {
  const rows = (flights, arriving) => flights
    .filter(f => f.locationAndStatus?.flightLegStatus !== 'DEL')
    .map(f => toRow(f, arriving));
  return [...rows(arrivals, true), ...rows(departures, false)].sort((a, b) => a.latest - b.latest);
}
