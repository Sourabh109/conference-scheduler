// Deterministic pseudo-random generator for reproducible examples.
export function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Construct a feasible hidden arrangement, then discard it. The solvers only
// receive the public constraints and preferences.
export function generateConference(seed = 42) {
  const random = randomSource(seed);
  const integer = n => Math.floor(random() * n);
  const rooms = [60, 80, 100, 140].map((capacity, i) => ({ id: `R${i + 1}`, capacity }));
  const speakerIds = shuffle(Array.from({ length: 12 }, (_, i) => `P${i + 1}`), random);
  const speakers = speakerIds.map((id, i) => {
    const base = Math.floor(i / 4);
    const available = new Set([base, base + 3]);
    while (available.size < 4) available.add(integer(6));
    return { id, available: [...available].sort((a, b) => a - b) };
  });
  const ids = shuffle(Array.from({ length: 24 }, (_, i) => `S${i + 1}`), random);
  const sessions = [];
  const earlier = [];
  for (let slot = 0; slot < 6; slot++) {
    const base = slot % 3;
    const present = shuffle(speakerIds.slice(base * 4, base * 4 + 4), random);
    for (let room = 0; room < 4; room++) {
      const id = ids[slot * 4 + room];
      const predecessors = slot > 0 && random() < 0.45
        ? [earlier[integer(earlier.length)]] : [];
      sessions.push({
        id, speakerId: present[room],
        attendees: Math.ceil(rooms[room].capacity * (0.48 + random() * 0.52)),
        predecessors,
        preferredSlot: random() < 0.4 ? slot : integer(6),
        preferredRoom: random() < 0.45 ? rooms[room].id : rooms[integer(4)].id,
      });
    }
    earlier.push(...ids.slice(slot * 4, slot * 4 + 4));
  }
  return { slots: 6, rooms, speakers, sessions: shuffle(sessions, random) };
}
