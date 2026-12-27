// Independent of the solver: validate a complete timetable from public data.
export function validateSchedule(conference, schedule) {
  const errors = [];
  const sessions = new Map(conference.sessions.map(s => [s.id, s]));
  const rooms = new Map(conference.rooms.map(r => [r.id, r]));
  const speakers = new Map(conference.speakers.map(p => [p.id, p]));
  const assigned = new Map();
  const occupied = new Set();
  const speaking = new Set();
  for (const entry of schedule) {
    const session = sessions.get(entry.sessionId);
    const room = rooms.get(entry.roomId);
    if (!session) { errors.push(`Unknown session ${entry.sessionId}`); continue; }
    if (assigned.has(session.id)) errors.push(`Duplicate session ${session.id}`);
    assigned.set(session.id, entry);
    if (!Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= conference.slots) {
      errors.push(`Invalid slot for ${session.id}`);
      continue;
    }
    if (!room) errors.push(`Unknown room ${entry.roomId}`);
    else if (session.attendees > room.capacity) errors.push(`Capacity exceeded for ${session.id}`);
    const roomKey = `${entry.slot}|${entry.roomId}`;
    if (occupied.has(roomKey)) errors.push(`Room collision at ${roomKey}`);
    occupied.add(roomKey);
    const speaker = speakers.get(session.speakerId);
    if (!speaker?.available.includes(entry.slot)) errors.push(`Speaker unavailable for ${session.id}`);
    const speakerKey = `${entry.slot}|${session.speakerId}`;
    if (speaking.has(speakerKey)) errors.push(`Speaker collision at ${speakerKey}`);
    speaking.add(speakerKey);
  }
  for (const session of conference.sessions) {
    const current = assigned.get(session.id);
    if (!current) { errors.push(`Missing session ${session.id}`); continue; }
    for (const id of session.predecessors) {
      const previous = assigned.get(id);
      if (!previous || previous.slot >= current.slot) errors.push(`Prerequisite ${id} must precede ${session.id}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

// Lower is better. Each slot of distance costs 2, and a room mismatch costs 3.
export function preferenceScore(conference, schedule) {
  const sessions = new Map(conference.sessions.map(s => [s.id, s]));
  return schedule.reduce((sum, entry) => {
    const s = sessions.get(entry.sessionId);
    return sum + 2 * Math.abs(entry.slot - s.preferredSlot) + (entry.roomId === s.preferredRoom ? 0 : 3);
  }, 0);
}
