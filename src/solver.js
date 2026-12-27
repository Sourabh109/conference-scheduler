import { preferenceScore, validateSchedule } from './validate.js';
import { randomSource } from './data.js';

// Strategy 1: depth-first constraint search with minimum remaining values.
export function constraintSearch(c, { nodeLimit = 250000 } = {}) {
  const stats = { nodes: 0, domainChecks: 0, matchingChecks: 0, restarts: 0, limitReached: false };
  const sessions = new Map(c.sessions.map(s => [s.id, s]));
  const successors = new Map(c.sessions.map(s => [s.id, []]));
  for (const s of c.sessions) {
    for (const p of s.predecessors) {
      if (!sessions.has(p)) return { schedule: null, stats, reason: `Unknown prerequisite ${p}` };
      successors.get(p).push(s.id);
    }
  }
  const speakers = new Map(c.speakers.map(p => [p.id, p]));
  const cells = [];
  for (let slot = 0; slot < c.slots; slot++) {
    for (const room of c.rooms) cells.push({ slot, roomId: room.id, capacity: room.capacity });
  }
  const domains = new Map(c.sessions.map(s => [s.id, cells.filter(cell =>
    cell.capacity >= s.attendees && speakers.get(s.speakerId)?.available.includes(cell.slot))]));
  const assigned = new Map();
  const occupied = new Set();
  const speaking = new Set();
  const random = randomSource(8301);
  let attemptNodes = 0;
  let interrupted = false;
  function shuffle(values) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
  }
  function allowed(s, cell) {
    stats.domainChecks++;
    if (occupied.has(`${cell.slot}|${cell.roomId}`) || speaking.has(`${cell.slot}|${s.speakerId}`)) return false;
    for (const p of s.predecessors) if (assigned.has(p) && assigned.get(p).slot >= cell.slot) return false;
    for (const n of successors.get(s.id)) if (assigned.has(n) && assigned.get(n).slot <= cell.slot) return false;
    return true;
  }
  function visit() {
    if (assigned.size === c.sessions.length) return true;
    if (stats.nodes >= nodeLimit || attemptNodes >= 500) { interrupted = true; return false; }
    stats.nodes++;
    attemptNodes++;
    let best = null;
    let choices = null;
    const remaining = new Map();
    for (const s of c.sessions) {
      if (assigned.has(s.id)) continue;
      const options = domains.get(s.id).filter(cell => allowed(s, cell));
      if (options.length === 0) return false;
      remaining.set(s.id, options);
    }
    // Propagate prerequisite bounds until no domain changes.
    let changed;
    do {
      changed = false;
      for (const s of c.sessions) {
        if (!remaining.has(s.id)) continue;
        for (const p of s.predecessors) {
          if (!remaining.has(p)) continue;
          const before = remaining.get(p);
          const after = remaining.get(s.id);
          const earliest = Math.min(...before.map(cell => cell.slot));
          const latest = Math.max(...after.map(cell => cell.slot));
          const newBefore = before.filter(cell => cell.slot < latest);
          const newAfter = after.filter(cell => cell.slot > earliest);
          if (!newBefore.length || !newAfter.length) return false;
          if (newBefore.length !== before.length || newAfter.length !== after.length) changed = true;
          remaining.set(p, newBefore);
          remaining.set(s.id, newAfter);
        }
      }
    } while (changed);
    // A bipartite matching detects room/slot shortages across sessions early.
    // It is a necessary condition, so pruning here preserves completeness.
    stats.matchingChecks++;
    const matching = new Map();
    function augment(id, seen) {
      for (const cell of remaining.get(id)) {
        if (seen.has(cell)) continue;
        seen.add(cell);
        if (!matching.has(cell) || augment(matching.get(cell), seen)) {
          matching.set(cell, id);
          return true;
        }
      }
      return false;
    }
    const ordered = [...remaining.keys()].sort((a, b) => remaining.get(a).length - remaining.get(b).length);
    for (const id of ordered) if (!augment(id, new Set())) return false;
    for (const s of c.sessions) {
      if (assigned.has(s.id)) continue;
      const options = remaining.get(s.id);
      const degree = s.predecessors.length + successors.get(s.id).length;
      const bestDegree = best ? best.predecessors.length + successors.get(best.id).length : -1;
      if (!choices || options.length < choices.length || (options.length === choices.length && degree > bestDegree)) {
        best = s;
        choices = options;
      }
    }
    for (const cell of choices) {
      const roomKey = `${cell.slot}|${cell.roomId}`;
      const speakerKey = `${cell.slot}|${best.speakerId}`;
      assigned.set(best.id, { sessionId: best.id, slot: cell.slot, roomId: cell.roomId });
      occupied.add(roomKey);
      speaking.add(speakerKey);
      if (visit()) return true;
      assigned.delete(best.id);
      occupied.delete(roomKey);
      speaking.delete(speakerKey);
      if (interrupted) return false;
    }
    return false;
  }
  let found = false;
  while (true) {
    found = visit();
    if (found || !interrupted) break;
    if (stats.nodes >= nodeLimit) { stats.limitReached = true; break; }
    stats.restarts++;
    attemptNodes = 0;
    interrupted = false;
    for (const options of domains.values()) shuffle(options);
  }
  return {
    schedule: found ? c.sessions.map(s => assigned.get(s.id)) : null,
    stats,
    reason: found ? null : stats.limitReached ? 'Search node limit reached' : 'No feasible schedule',
  };
}

// Strategy 2: best-improvement local search over pairs of occupied cells.
// The initial feasible timetable comes from Strategy 1; its cost is reported.
export function improveSchedule(c, initial, { maxRounds = 100 } = {}) {
  if (!validateSchedule(c, initial).valid) throw new Error('Initial schedule must be feasible');
  let schedule = initial.map(e => ({ ...e }));
  let score = preferenceScore(c, schedule);
  const stats = { rounds: 0, neighborChecks: 0, feasibilityChecks: 0 };
  for (let round = 0; round < maxRounds; round++) {
    let best = null;
    let bestScore = score;
    for (let i = 0; i < schedule.length; i++) {
      for (let j = i + 1; j < schedule.length; j++) {
        stats.neighborChecks++;
        const a = schedule[i];
        const b = schedule[j];
        const candidate = [...schedule];
        candidate[i] = { ...a, slot: b.slot, roomId: b.roomId };
        candidate[j] = { ...b, slot: a.slot, roomId: a.roomId };
        const candidateScore = preferenceScore(c, candidate);
        if (candidateScore >= bestScore) continue;
        stats.feasibilityChecks++;
        if (!validateSchedule(c, candidate).valid) continue;
        best = candidate;
        bestScore = candidateScore;
      }
    }
    if (!best) break;
    schedule = best;
    score = bestScore;
    stats.rounds++;
  }
  return { schedule, stats };
}
