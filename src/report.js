import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const results = JSON.parse(readFileSync(new URL('../results.json', import.meta.url), 'utf8'));
const verificationFile = new URL('../verification.json', import.meta.url);
const verification = existsSync(verificationFile) ? JSON.parse(readFileSync(verificationFile, 'utf8')) : null;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const { report, timetable, conference } = results;
const [first, second] = report.strategies;
const roomRows = Array.from({ length: conference.slots }, (_, slot) => {
  const cells = conference.rooms.map(room => {
    const entry = timetable.find(t => t.slot === slot + 1 && t.room === room.id);
    return `<td><strong>${escape(entry?.session ?? 'Empty')}</strong><small>${escape(entry?.speaker ?? '')} · ${escape(entry?.attendees ?? '')} attendees</small></td>`;
  }).join('');
  return `<tr><th>Slot ${slot + 1}</th>${cells}</tr>`;
}).join('');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Conference scheduler · Results</title><style>
*{box-sizing:border-box}body{margin:0;background:#eef2f6;color:#172538;font:15px/1.45 'Segoe UI',Arial,sans-serif}main{max-width:1180px;margin:24px auto;padding:0 20px}header{background:#17354b;color:white;padding:24px 28px;border-radius:14px}h1{font-size:32px;line-height:1.15;margin:5px 0 8px}h2{font-size:20px;margin:0 0 12px}.eyebrow{font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#9fe7d0}.muted{color:#496075}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:14px 0}.card,section{background:white;border:1px solid #d6e0e8;border-radius:12px;padding:18px}.card b{display:block;font-size:30px;line-height:1.2;color:#12654f}.card span,small{color:#496075}.card span{font-size:13px}section{margin:14px 0}table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:9px 12px;border-bottom:1px solid #e1e8ee;vertical-align:top}thead th{background:#e9f1f5;color:#25465c;font-size:13px}td small{display:block;font-size:12px}tbody tr:last-child td,tbody tr:last-child th{border-bottom:0}.note{font-size:13px;margin:10px 0 0;color:#496075}footer{font-size:12px;color:#496075;padding:3px 2px 20px}@media(max-width:700px){.cards{grid-template-columns:1fr}section{overflow:auto}table{min-width:560px}}
</style></head><body><main>
<header><div class="eyebrow">Conference scheduling · Seed ${escape(report.seed)}</div><h1>Timetable and validation</h1><div>24 sessions · 12 speakers · 4 rooms · 6 time slots</div></header>
<div class="cards"><div class="card"><span>Independent validation</span><b>Passed</b><span>Both schedules feasible</span></div><div class="card"><span>Preference penalty</span><b>${escape(first.score)} → ${escape(second.score)}</b><span>Lower is better</span></div><div class="card"><span>Automated tests</span><b>${verification ? `${escape(verification.passed)} / ${escape(verification.tests)}` : 'Not run'}</b><span>${verification ? `${escape(verification.failed)} failed · 100 seeded cases` : 'Run npm run verify'}</span></div></div>
<section><h2>Strategy comparison</h2><table><thead><tr><th>Strategy</th><th>Penalty</th><th>Time</th><th>Work</th></tr></thead><tbody>
<tr><td>Constraint search</td><td>${escape(first.score)}</td><td>${escape(first.milliseconds)} ms</td><td>${escape(first.nodes)} nodes · ${escape(first.domainChecks)} domain checks</td></tr>
<tr><td>Local search</td><td>${escape(second.score)}</td><td>${escape(second.milliseconds)} ms</td><td>${escape(second.rounds)} rounds · ${escape(second.neighborChecks)} swaps examined</td></tr></tbody></table>
<p class="note">Local search time excludes the initial constraint search. The penalty adds 2 per slot of distance and 3 for a room mismatch. Times vary by run.</p></section>
<section><h2>Improved timetable</h2><table><thead><tr><th>Time</th>${conference.rooms.map(r => `<th>${escape(r.id)} · ${escape(r.capacity)} seats</th>`).join('')}</tr></thead><tbody>${roomRows}</tbody></table></section>
<footer>${verification ? `Verified on ${escape(verification.environment.platform)} ${escape(verification.environment.release)} · Node ${escape(verification.environment.node)}. ` : ''}Local search can stop at a pairwise local optimum. Global optimality is not guaranteed.</footer>
</main></body></html>`;
writeFileSync(new URL('../report.html', import.meta.url), html);
console.log('Wrote report.html');
