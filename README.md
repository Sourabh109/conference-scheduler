# Conference scheduler

A dependency-free Node.js project that schedules 24 sessions across 4 rooms and 6 time slots, with 12 speakers. The example is reproducible from seed 42.

## Run on Windows

Install Node.js 20 or later if it is not already present. No package installation is required.

```powershell
npm.cmd run demo
npm.cmd run verify
npm.cmd run report
```

Run these commands from this directory. `demo` writes `results.json` and prints the timetable. `verify` runs the automated tests and writes `verification.json`. `report` creates `report.html`, which can be opened in a browser. `npm.cmd test` also runs the tests without saving a verification summary.

On macOS or Linux, use `npm` in place of `npm.cmd`. The optional `src/render-summary.ps1` creates the summary image on Windows using .NET drawing support.

## Scheduling rules

Every session is assigned once. A room can host at most one session per slot. A speaker can present at most one session per slot and only during their availability. Room capacity must cover expected attendance. Every prerequisite must occur in an earlier slot.

The preference penalty is twice the distance from the preferred slot plus 3 when the assigned room differs from the preferred room. Lower scores are better. Slot indices in JSON are zero-based. The printed timetable and HTML use one-based slot numbers.

## Strategies

1. Constraint search uses depth-first search, minimum remaining values, prerequisite bound propagation, room-slot matching to prune impossible branches, and deterministic shuffled restarts after 500 nodes. It returns a feasible schedule, proves infeasibility when the search is exhausted, or reports a node limit when the budget is exhausted.
2. Local search starts from the first strategy's feasible schedule and repeatedly takes the best feasible, strictly improving pairwise swap of occupied cells. Its reported time excludes initialization. It can stop at a local optimum or at the round limit and does not guarantee a global optimum.

`src/validate.js` checks a finished schedule independently of the search logic. The tests cover invalid schedules, impossible inputs, search limits, and 100 reproducible generated conferences. The generated instances contain a hidden feasible arrangement that is discarded before solving.

## Files

- `src/data.js` generates deterministic example inputs.
- `src/solver.js` implements the two strategies.
- `src/validate.js` validates schedules and computes preference penalties.
- `test/scheduler.test.js` contains the automated tests.
- `results.json` contains the example input, both schedules, scores and work counts.
- `verification.json` records the most recent verification run.
- `report.html` displays the example timetable and comparison.

## Environment and limits

Verified on Windows with PowerShell 7.7.0, Node.js 24.15.0 and npm 11.12.1. Git 2.50.1 and Python 3.13.5 were present. Neither is needed to run this project. No dependencies were installed or system settings changed.

The generator is designed for the demonstration dimensions. The solver expects well-formed input with unique IDs and valid numeric fields. Large or tightly constrained instances may reach the search budget. Local search only swaps occupied cells and can miss improvements requiring empty cells or multi-session moves. Timings vary by machine and run.
