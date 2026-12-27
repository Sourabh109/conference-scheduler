import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { generateConference } from './data.js';
import { constraintSearch, improveSchedule } from './solver.js';
import { preferenceScore, validateSchedule } from './validate.js';

const conference = generateConference(42);
let start = performance.now();
const first = constraintSearch(conference);
const searchMs = performance.now() - start;
if (!first.schedule) throw new Error(first.reason);
start = performance.now();
const improved = improveSchedule(conference, first.schedule);
const improveMs = performance.now() - start;
for (const result of [first, improved]) {
  const check = validateSchedule(conference, result.schedule);
  if (!check.valid) throw new Error(check.errors.join('\n'));
}
const report = {
  seed: 42,
  dimensions: { sessions: 24, speakers: 12, rooms: 4, slots: 6 },
  scoreMeaning: 'Lower is better. Slot distance costs 2 per slot; room mismatch costs 3.',
  strategies: [
    { name: 'Constraint search', score: preferenceScore(conference, first.schedule), milliseconds: +searchMs.toFixed(2), ...first.stats },
    { name: 'Local search', score: preferenceScore(conference, improved.schedule), milliseconds: +improveMs.toFixed(2), includesInitialization: false, ...improved.stats },
  ],
  validation: 'Both schedules passed independent validation',
};
const timetable = improved.schedule.map(entry => {
  const session = conference.sessions.find(s => s.id === entry.sessionId);
  return { slot: entry.slot + 1, room: entry.roomId, session: entry.sessionId, speaker: session.speakerId, attendees: session.attendees };
}).sort((a, b) => a.slot - b.slot || a.room.localeCompare(b.room));
const target = fileURLToPath(new URL('../', import.meta.url));
writeFileSync(`${target}/results.json`, JSON.stringify({ report, conference, timetable, initialSchedule: first.schedule, improvedSchedule: improved.schedule }, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
console.table(timetable);
