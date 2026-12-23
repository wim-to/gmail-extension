Full audit of Gmail extension. First run 2026-12-04, second run 2026-12-15 (this file covers both; the second run re-checked every open point and went through the whole extension again in a real Chromium with the extension loaded). Areas: functional bugs, visual bugs, architecture, account and data security.

**Third run, 2026-12-22:** three more findings (two Medium, one Low), all fixed: see "Third run" in `docs/audit/findings.md`. 34 tests pass. The counts below are those of the first two runs.

**Fourth run, 2026-12-23:** 14 findings (4 Medium, 10 Low), 10 fixed, 4 suspected and open because they need a real Gmail: see "Fourth run" in `docs/audit/findings.md`. 50 tests pass.

# Counts

| Severity | Found | Fixed | Open, won't fix or proposal |
| --- | --- | --- | --- |
| Critical | 0 | 0 | 0 |
| High | 0 | 0 | 0 |
| Medium | 2 | 2 | 0 |
| Low | 11 | 8 | 3 (G-1, G-5 open; G-3 not reproduced) |

GV-2 counts as fixed: its placeholder half is fixed, the switch-thumb half is left as Chrome has it.

# Findings

Details of each finding (what happens, how it is reached, evidence) are in `docs/audit/findings.md`.

| Id | Title | Severity | Evidence | Status | Note |
| --- | --- | --- | --- | --- | --- |
| G-1 | Chip lends credibility to a spoofed sender domain | Low | SUSPECTED | **OPEN** | A trust cue, no code path; needs a wording decision |
| G-2 | Domain heuristics miss common cases | Low | CONFIRMED | **FIXED** | 121 suffixes, 61 default providers |
| G-3 | Dark theme starts after an asynchronous read | Low | NOT REPRODUCED | **WON'T FIX** | In place 16 ms after page start, before first paint |
| G-4 | architecture.md said the 500 ms interval always runs | Low | CONFIRMED | **FIXED** | 2026-12-04 |
| G-5 | Vendored message check trusts any host containing "google." | Low | SUSPECTED | **OPEN** | One boolean; vendored file left at four patches |
| GV-1 | Tab labels wrap in Dutch, German and Spanish | Low | CONFIRMED | **FIXED** | Tabs sized by their label |
| GV-2 | Dark mode: placeholder and switch-thumb contrast | Low | CONFIRMED | **FIXED** (placeholder) | Thumb 2.96:1 is Chrome's own value |
| G-6 | Copy permalink from a frame inside Gmail copies the previous email | Medium | CONFIRMED | **FIXED** | Failing test first |
| G-7 | A switch that can't be saved flips back without a message | Low | CONFIRMED | **FIXED** | One error bar on every tab |
| G-8 | Sender labels tab taller than Chrome's 600 px popup | Medium | CONFIRMED (measured) | **FIXED** | 631-671 px, now 540-579 px |
| G-9 | German "Sie"/"du", reset button wording, description without dark mode | Low | CONFIRMED | **FIXED** | Six languages |
| G-10 | Docs out of step with the code, old repository address | Low | CONFIRMED | **FIXED** | docs |
| G-11 | No tests | Low | CONFIRMED | **FIXED** | 22 tests; workflow is a proposal |

# Proposals (owner's decision)

1. **Run the tests on GitHub.** A small workflow that runs `node --test` on every pull request and push to `main`. The tests exist now but only run when someone runs them. Adding a workflow is new infrastructure for this repository, so it was left out.
2. **A line about forged senders (G-1).** The chip shows the address as the mail states it. A short sentence in the popup ("shows the sender as written in the email; it is not a check") would say so. New help text in six languages; not added without asking.

# Visual pass

The popup in Chromium with the extension loaded, 6 languages, light and dark, 3 tabs: `docs/audit/screens/popup-<language>-<light|dark>-<tab>.png`, plus `popup-de-dark-labels-save-error.png`. No overflow, tabs on one line, tallest tab 579 px. The chip and the toast were looked at on a stand-in page only.

Not judged: anything inside real Gmail.

# Verified sound

See `docs/audit/findings.md`, "Verified sound": message handling, no injection from email content, account detection, the permalink rule, the reload hint, chips and dark mode in Chromium, the popup's keyboard use and contrast, permissions, secrets.

# Residual risks

- Nothing was tried on a live Gmail page; Gmail's markup, frames and address formats are assumed from code and the owner's earlier read-only check (decisions.md, 2026-12-04).
- G-6's fix rests on emails being part of Gmail's own page. That has to be true for Copy permalink to work at all, so it cannot break a working case, but it was not observed live.
- The tests cover the worker, the address rules, the domain logic and the translations. `favicon.js`'s page work, `popup.js` and the vendored script have none.
- No workflow runs the tests.

# Gates, baseline and final

| Gate | Baseline | Final |
| --- | --- | --- |
| Tests (`node --test`) | none in this repository | 22 pass, 0 fail |
| Syntax check of every script | pass | pass |
| Locale keys identical in 6 languages | pass | pass (tested) |
| Console errors with the extension loaded | none | none |
| GitHub checks | none configured | none configured |
