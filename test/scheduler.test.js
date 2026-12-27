import test from 'node:test';
import assert from 'node:assert/strict';
import { generateConference } from '../src/data.js';
import { constraintSearch, improveSchedule } from '../src/solver.js';
import { validateSchedule, preferenceScore } from '../src/validate.js';

function fixture() {
  const conference = {
    slots: 3,
    rooms: [{ id: 'small', capacity: 50 }, { id: 'big', capacity: 100 }],
    speakers: [{ id: 'p1', available: [0, 2] }, { id: 'p2', available: [0, 1, 2] }],
    sessions: [
      { id: 'A', speakerId: 'p1', attendees: 40, predecessors: [], preferredSlot: 0, preferredRoom: 'small' },
      { id: 'B', speakerId: 'p2', attendees: 90, predecessors: ['A'], preferredSlot: 1, preferredRoom: 'big' },
      { id: 'C', speakerId: 'p1', attendees: 40, predecessors: [], preferredSlot: 2, preferredRoom: 'small' },
    ],
  };
  const schedule = [
    { sessionId: 'A', slot: 0, roomId: 'small' },
    { sessionId: 'B', slot: 1, roomId: 'big' },
    { sessionId: 'C', slot: 2, roomId: 'small' },
  ];
  return { conference, schedule };
}

test('valid timetable and zero preference cost', () => {
  const { conference, schedule } = fixture();
  assert.equal(validateSchedule(conference, schedule).valid, true);
  assert.equal(preferenceScore(conference, schedule), 0);
});

const invalidCases = [
  ['missing session', s => s.pop(), /Missing session/],
  ['duplicate session', s => s.push({ ...s[0] }), /Duplicate session/],
  ['unknown session', s => { s[0].sessionId = 'unknown'; }, /Unknown session/],
  ['unknown room', s => { s[0].roomId = 'unknown'; }, /Unknown room/],
  ['slot below range', s => { s[0].slot = -1; }, /Invalid slot/],
  ['slot above range', s => { s[0].slot = 3; }, /Invalid slot/],
  ['fractional slot', s => { s[0].slot = 0.5; }, /Invalid slot/],
  ['capacity exceeded', s => { s[1].roomId = 'small'; }, /Capacity exceeded/],
  ['speaker unavailable', s => { s[0].slot = 1; }, /Speaker unavailable/],
  ['speaker collision', s => { s[2].slot = 0; s[2].roomId = 'big'; }, /Speaker collision/],
  ['room collision', s => { s[2].slot = 0; }, /Room collision/],
  ['prerequisite at same time', s => { s[1].slot = 0; }, /Prerequisite/],
  ['prerequisite after dependent', s => { s[1].slot = 0; s[0].slot = 2; }, /Prerequisite/],
];
for (const [name, mutate, expected] of invalidCases) {
  test(`validator rejects ${name}`, () => {
    const { conference, schedule } = fixture();
    mutate(schedule);
    const result = validateSchedule(conference, schedule);
    assert.equal(result.valid, false);
    assert.match(result.errors.join('\n'), expected);
  });
}

test('search solves a small instance', () => {
  const { conference } = fixture();
  const result = constraintSearch(conference);
  assert.ok(result.schedule);
  assert.equal(validateSchedule(conference, result.schedule).valid, true);
});
test('search proves an impossible capacity instance', () => {
  const { conference } = fixture();
  conference.sessions[0].attendees = 101;
  const result = constraintSearch(conference);
  assert.equal(result.schedule, null);
  assert.equal(result.reason, 'No feasible schedule');
});
test('search rejects unknown prerequisites', () => {
  const { conference } = fixture();
  conference.sessions[0].predecessors = ['missing'];
  assert.match(constraintSearch(conference).reason, /Unknown prerequisite/);
});
test('cyclic prerequisites cannot be scheduled', () => {
  const { conference } = fixture();
  conference.sessions[0].predecessors = ['B'];
  assert.equal(constraintSearch(conference).reason, 'No feasible schedule');
});
test('search reports a budget limit without claiming infeasibility', () => {
  const { conference } = fixture();
  const result = constraintSearch(conference, { nodeLimit: 0 });
  assert.equal(result.reason, 'Search node limit reached');
  assert.equal(result.stats.limitReached, true);
});
test('local search rejects an invalid initial timetable', () => {
  const { conference } = fixture();
  assert.throws(() => improveSchedule(conference, []), /feasible/);
});
test('local search leaves an optimal timetable unchanged', () => {
  const { conference, schedule } = fixture();
  const result = improveSchedule(conference, schedule);
  assert.deepEqual(result.schedule, schedule);
  assert.equal(result.stats.rounds, 0);
});
test('data generation is reproducible', () => {
  assert.deepEqual(generateConference(17), generateConference(17));
  assert.notDeepEqual(generateConference(17), generateConference(18));
});

for (let seed = 0; seed < 100; seed++) {
  test(`generated conference seed ${seed}`, () => {
    const conference = generateConference(seed);
    const first = constraintSearch(conference);
    assert.ok(first.schedule, first.reason ?? 'No schedule');
    assert.deepEqual(validateSchedule(conference, first.schedule).errors, []);
    const improved = improveSchedule(conference, first.schedule);
    assert.deepEqual(validateSchedule(conference, improved.schedule).errors, []);
    assert.ok(preferenceScore(conference, improved.schedule) <= preferenceScore(conference, first.schedule));
  });
}
