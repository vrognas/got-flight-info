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

// Merges Swedavia's arrivals and departures into one list with the latest scheduled time first
export function toList(arrivals, departures) {
  const rows = (flights, arriving) => flights
    .filter(f => f.locationAndStatus?.flightLegStatus !== 'DEL')
    .map(f => toRow(f, arriving));
  return [...rows(arrivals, true), ...rows(departures, false)].sort((a, b) => b.scheduled - a.scheduled);
}
