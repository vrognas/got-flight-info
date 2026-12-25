import test from 'node:test';
import assert from 'node:assert/strict';
import { toList } from './flights.mjs';

const leg = { departureAirportIcao: 'ENGM', arrivalAirportIcao: 'ESGG' };
const arrival = (flightId, arrivalTime, extra) => ({ flightId, arrivalTime, flightLegIdentifier: { callsign: 'TST' + flightId, ...leg }, airlineOperator: { icao: 'TST', name: 'Test Air' }, ...extra });
const departure = (flightId, departureTime) => ({ flightId, departureTime, flightLegIdentifier: { departureAirportIcao: 'ESGG', arrivalAirportIcao: 'LFPG' } });

test('merges arrivals and departures, latest scheduled first, even when delayed', () => {
  const list = toList(
    [arrival('1', { scheduledUtc: '2026-12-25T10:00:00Z', estimatedUtc: '2026-12-25T12:00:00Z' }), arrival('2', { scheduledUtc: '2026-12-25T09:00:00Z', actualUtc: '2026-12-25T09:05:00Z' })],
    [departure('AB3', { scheduledUtc: '2026-12-25T11:00:00Z' })],
  );
  assert.deepEqual(list.map(f => [f.callsign, f.arriving, f.route, f.operator]), [
    ['AB3', false, 'LFPG', ''], ['TST1', true, 'ENGM', 'TST'], ['TST2', true, 'ENGM', 'TST'],
  ]);
  assert.equal(list[2].actual, Date.parse('2026-12-25T09:05:00Z'));
  assert.equal(list[1].estimated, Date.parse('2026-12-25T12:00:00Z'));
  assert.equal(list[1].actual, null);
});

test('drops the time from the landed status only', () => {
  const status = text => toList([arrival('1', {}, { locationAndStatus: { flightLegStatusEnglish: text } })], [])[0].status;
  assert.deepEqual(['Landed 07:29', 'Delayed 07:29', 'Scheduled'].map(status), ['Landed', 'Delayed 07:29', 'Scheduled']);
});

test('marks cancelled flights', () => {
  const list = toList([arrival('1', {}, { locationAndStatus: { flightLegStatus: 'CAN' } }), arrival('2', {})], []);
  assert.deepEqual(list.map(f => f.cancelled), [true, false]);
});

test('reads times without Z as UTC', () => {
  assert.equal(toList([arrival('1', { scheduledUtc: '2026-12-25T10:00:00' })], [])[0].scheduled, Date.parse('2026-12-25T10:00:00Z'));
});

test('hides deleted flights and names flights without callsign or flight number', () => {
  const list = toList([
    arrival('GONE', {}, { locationAndStatus: { flightLegStatus: 'DEL' } }),
    arrival('', {}, { flightLegIdentifier: { aircraftRegistration: 'SEABC' } }),
  ], []);
  assert.deepEqual(list.map(f => [f.callsign, f.scheduled]), [['SEABC', null]]);
});
