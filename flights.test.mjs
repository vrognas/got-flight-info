import test from 'node:test';
import assert from 'node:assert/strict';
import { toList } from './flights.mjs';

const arrival = (flightId, arrivalTime, extra) => ({ flightId, airlineOperator: { name: 'Test Air' }, departureAirportEnglish: 'Oslo', arrivalTime, locationAndStatus: { flightLegStatus: 'SCH' }, ...extra });
const departure = (flightId, departureTime) => ({ flightId, arrivalAirportEnglish: 'Paris', departureTime });

test('merges arrivals and departures in order of their latest time', () => {
  const list = toList(
    [arrival('AB1', { scheduledUtc: '2026-12-25T10:00:00Z', estimatedUtc: '2026-12-25T12:00:00Z' }), arrival('AB2', { scheduledUtc: '2026-12-25T09:00:00Z', actualUtc: '2026-12-25T09:05:00Z' })],
    [departure('AB3', { scheduledUtc: '2026-12-25T11:00:00Z' })],
  );
  assert.deepEqual(list.map(f => [f.id, f.arriving, f.airport, f.done]), [
    ['AB2', true, 'Oslo', true], ['AB3', false, 'Paris', false], ['AB1', true, 'Oslo', false],
  ]);
  assert.deepEqual(list.map(f => f.airline), ['Test Air', '', 'Test Air']);
  assert.equal(list[0].latest, Date.parse('2026-12-25T09:05:00Z'));
});

test('reads times without Z as UTC', () => {
  assert.equal(toList([arrival('AB1', { scheduledUtc: '2026-12-25T10:00:00' })], [])[0].scheduled, Date.parse('2026-12-25T10:00:00Z'));
});

test('hides deleted flights and names flights without a flight number', () => {
  const list = toList([
    arrival('GONE', {}, { locationAndStatus: { flightLegStatus: 'DEL' } }),
    arrival('', {}, { flightLegIdentifier: { callsign: '', aircraftRegistration: 'SE-ABC' } }),
  ], []);
  assert.deepEqual(list.map(f => [f.id, f.latest]), [['SE-ABC', null]]);
});
