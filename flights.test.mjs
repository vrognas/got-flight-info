import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, swedishDay, toList, withNight } from './flights.mjs';

const leg = { departureAirportIcao: 'ENGM', arrivalAirportIcao: 'ESGG' };
const arrival = (flightId, arrivalTime, extra) => ({ flightId, arrivalTime, flightLegIdentifier: { callsign: 'TST' + flightId, ...leg }, airlineOperator: { icao: 'TST', name: 'Test Air' }, ...extra });
const departure = (flightId, departureTime) => ({ flightId, departureTime, flightLegIdentifier: { departureAirportIcao: 'ESGG', arrivalAirportIcao: 'LFPG' } });

test('merges arrivals and departures in scheduled order, even when delayed', () => {
  const list = toList(
    [arrival('1', { scheduledUtc: '2026-12-25T10:00:00Z', estimatedUtc: '2026-12-25T12:00:00Z' }), arrival('2', { scheduledUtc: '2026-12-25T09:00:00Z', actualUtc: '2026-12-25T09:05:00Z' })],
    [departure('AB3', { scheduledUtc: '2026-12-25T11:00:00Z' })],
  );
  assert.deepEqual(list.map(f => [f.callsign, f.arriving, f.route, f.operator]), [
    ['TST2', true, 'ENGM', 'TST'], ['TST1', true, 'ENGM', 'TST'], ['AB3', false, 'LFPG', ''],
  ]);
  assert.equal(list[0].actual, Date.parse('2026-12-25T09:05:00Z'));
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

test('uses Swedish days, also just after midnight', () => {
  assert.equal(swedishDay(Date.parse('2026-12-25T22:59:00Z')), '2026-12-25'); // 23:59
  assert.equal(swedishDay(Date.parse('2026-12-25T23:30:00Z')), '2026-12-26'); // 00:30
  assert.equal(swedishDay(Date.parse('2026-07-01T22:30:00Z')), '2026-07-02'); // 00:30 in summer
  assert.deepEqual([addDays('2026-12-31', 1), addDays('2026-03-01', -1)], ['2027-01-01', '2026-02-28']);
});

test('a day also shows the flights around midnight', () => {
  const at = (callsign, scheduled, extra) => ({ callsign, scheduled: Date.parse(scheduled), estimated: null, actual: null, cancelled: false, ...extra });
  const list = withNight(
    [
      at('ONTIME', '2026-12-25T22:00:00Z'),
      at('CANCELLED', '2026-12-25T22:50:00Z', { estimated: Date.parse('2026-12-25T23:20:00Z'), cancelled: true }),
      at('LATE', '2026-12-25T22:50:00Z', { estimated: Date.parse('2026-12-25T23:20:00Z') }),
      at('LANDED', '2026-12-25T22:55:00Z', { actual: Date.parse('2026-12-25T23:01:00Z') }),
    ],
    [at('TODAY', '2026-12-26T10:00:00Z')],
    [at('NIGHT', '2026-12-26T23:05:00Z'), at('THREE', '2026-12-27T02:00:00Z')],
    '2026-12-26',
  );
  assert.deepEqual(list.map(f => f.callsign), ['LATE', 'LANDED', 'TODAY', 'NIGHT']);
});
