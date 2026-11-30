---
name: finish-the-job
description: "Drive one real project to its real deliverable, on a phone, against a deadline, the way an operator does — and record every minute blocked and every 'what am I supposed to do now?'. Use when comb, mischief and the persona panel have gone quiet but nobody has finished real work end to end, or before a deliverable is due."
keywords: [goal-driven, end-to-end, deliverable, phone, interruption, premise-audit, blocked-minutes, real-data]
---

# Finish the Job: Drive Real Work to the End

Comb grooms a path, mischief refuses it, and the persona panel tests whose path it is. All three still **inspect**: they walk a surface, judge it and move on. A human operator with a deadline does something else. They take one real project and try to get the thing they need out of it, on whatever device is in their hand, while life interrupts. One night of that found bugs that weeks of inspection had walked past, because the inspection never reached the final action on real data.

Same rules as every mode: [driving.md](driving.md) for the hands, [findings.md](findings.md) for what happens to a bug.

## Where to run

- **A dev or staging environment, or an authorized copy of the real project. Never production.** The environment rule is in [process.md → Phase 0](process.md#phase-0--deployment-lay-of-the-land); read it before the first run.
- **Get explicit authorization first** for a real external send (an email, an invoice, a filing), a signature with legal effect, or a restart of a shared service. Without it, stop at the final action and confirm that it is ready.
- **Keep the evidence private.** Put verbatim text and screenshots of real projects in the team's private tracker. Before anything goes public, redact client names, document content, URLs and project identifiers.

## The goal is the deliverable

Pick **one real project** (an authorized copy, per *Where to run*) and **one real deliverable** — the thing a user would come to the product for (for example "a draft I can send for review", "an export my client can open", "an invoice the customer can pay"). Drive it **on a phone** (375px viewport, touch, real scroll; a real device when you have one), against a stated deadline.

| Measure | Why |
|---|---|
| **Did the deliverable come out, and is it complete?** (yes / no) | The only success. Before you start, write down what the deliverable must contain. At the end, read it against that list, as in [comb.md](comb.md) knot 7. An export with a missing section is a "no". A run that files twenty bugs and produces no deliverable failed. |
| **Minutes blocked** | Every stretch where you could not move forward, with its start and end time. |
| **"What am I supposed to do now?" count** | Each time the screen left you without a next action. One per screen, counted. |

**Bugs found is not a metric.** It rewards combing one surface. Count the blocked minutes and the confusions; the bugs fall out of those.

Use real data: a project that already exists, with its real files, real history and real half-finished state. A fresh synthetic project starts from the one state the developers test every day.

## Three questions at every screen

Ask them in this order, and write down the answer when it is not obvious:

1. **What am I supposed to do here?** If the screen does not say, that is a confusion. Count it.
2. **What is it waiting on?** A job, another person, a decision, a deadline, nothing? If the system knows and the screen does not say, that is silent state.
3. **Why can't the system do this for me?** Every manual step is a claim that a human must do it. Test the claim (see the premise audit below).

## Interruption script — real life around the app

A real operator does not sit still for a whole run. Use the existing probes, and apply each one **mid-task on the deliverable path**, not on a page you are only looking at:

- **Step away:** idle past the real session, lease or token lifetime ([comb.md → Drive for time](comb.md#drive-for-time-not-just-for-path)), in the middle of a task. On return, act at once with no refresh.
- **A deploy lands, a second tab:** use [mischief.md](mischief.md) ("Human factor" in pattern 6, and "Deploy / degraded window" in front-door chaos) while a stage of the deliverable is in progress. Look for a run requeued as "Queued" with no reason, and for step timers that count from before the restart.
- **Next morning:** close everything and come back hours later to the same project. Can you tell where you were, what finished overnight and what is waiting on you? This one is only in this mode.

Count the blocked minutes after each interruption separately, so the report shows which interruption cost the most.

## Premise audit

Hold every manual button, step and decision against the product's promise (for example "AI drafts, the expert decides"). Each of these is a finding, even when it works:

- **A manual "Run" or "Build" button for work that should be automatic.** If the inputs are ready, why does the user have to start it?
- **A step that only copies a value from elsewhere.** The system already has the value; the user is a courier.
- **A decision the system waits on that does not look like a decision.** A status line, a warning or a greyed section that is really "you must choose" — with no choice offered.

## Finish the path

Reach the **final action** (the export, the send, the sign) on real data in every run. A real send or a real signature needs the authorization described in *Where to run*. The worst bugs sit past the checks that walk the path:

- every search failing at the start of a stage, invisible until the stage's output was read;
- one section that never drafted, because a guard refused the template's own placeholder marks as bad input.

Both passed every inspection that stopped at "the page loads and the button works". They showed only when someone needed the output.

## When blocked

1. **Record the words verbatim** — the exact error, label or empty state, with a screenshot and the time.
2. **Find a workaround** (another route, a refresh, an API call, a second account) and **keep going**. The run's job is the deliverable; a block is not the end of the run.
3. **Record the minutes lost**, from the moment you stopped moving to the moment you moved again.

A block is the **highest-severity finding** of the run. File it per [findings.md](findings.md), in the private tracker, with the minutes lost, the workaround and the words on screen.

## Pattern checklist

Each is a class this mode finds that inspection tends to miss. One generic example each:

| Pattern | Example |
|---|---|
| **Silent state** — the system knows, the screen doesn't say | A job is waiting on a reviewer; the page shows a plain spinner. |
| **Two surfaces for one fact, in different words** | Two timers for one run that disagree; two "Activity" buttons that open different lists; a sheet and a card that give the same status different names. |
| **A manual button for automatic work** | "Build export" when every input is ready and nothing else could happen next. |
| **Internal vocabulary leaking out** | A status reads `PENDING_GATE_B` or names a stage the user never saw. |
| **The AI's correct output shown as failure** | The model correctly answers "this section does not apply"; the screen says "could not draft this section". |
| **A recovery that points nowhere** | "Reload the page" when reload changes nothing; "Click Retry" when no Retry button exists. |
| **The phone treated as a narrow desktop** | The primary action sits below the fold; a toolbar wraps into boxes; titles are cut off with no way to read them. |
| **An interruption the code never planned for** | Return after five minutes and the first click fails because the lease lapsed while the screen still shows you holding it. |

## Report

One line per run: deliverable out (yes/no), minutes blocked, confusion count, device, project, build SHA. Then the blocks (verbatim words, minutes, workaround), then the premise-audit findings, then the rest. After the fixes, rerun the same deliverable on the fixed build. Use the [personas.md](personas.md) starting-state rule: restore a copy of the project in its state before the first run, because drafts or approvals left by run one make the numbers fall even when the bug is still there. Replay the same interruptions. Then check that the step that blocked run one now passes. The proof is lower numbers on that rerun.

## Anti-patterns

- **Combing one surface while the deliverable never moves.** Twenty polish findings on the first screen and no draft at the end is a failed run.
- **Filing without reaching the end.** A stop at the first knot leaves every bug past it unfound. Work around, keep going, file at the end too.
- **Testing only on fresh synthetic projects.** Real projects carry the history, the odd files and the half-finished states that break things. Synthetic data proves the demo.
- **Driving on a wide desktop and calling it mobile-checked.** Use the phone viewport for the whole run, not one screenshot.

## See also

- [comb.md](comb.md) — gentle happy-path grooming
- [mischief.md](mischief.md) — hostile, out-of-order abuse
- [personas.md](personas.md) — the first-time-user panel (the mobile persona is first-success, not a real deliverable)
- [driving.md](driving.md) · [findings.md](findings.md)
