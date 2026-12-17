# Bubilo — Issue and Bug Tracking Register

**Project:** Bubilo  
**Document Type:** Issue Tracking Register  
**Version:** 1.0  
**Created:** December 2026  
**Status:** Initial audit findings recorded

---

## 1. Purpose

This document tracks technical issues, audit findings, defects, and improvement tasks identified during Bubilo development.

An audit finding is not automatically a confirmed software defect. Each item must be investigated, reproduced where applicable, and verified before it is closed.

## 2. Issue Status Definitions

| Status | Meaning |
|---|---|
| Open | Finding requires investigation or remediation |
| In Progress | Work has started |
| Fixed | Code change has been implemented but not yet verified |
| Verified | Fix has been tested and confirmed |
| Closed | Issue has been resolved and documented |
| Deferred | Work is intentionally postponed with a recorded reason |
| Not Reproducible | Reported behavior could not be reproduced |

## 3. Severity Definitions

| Severity | Meaning |
|---|---|
| Critical | Severe security compromise, data breach, or major data loss |
| High | Serious security or core functionality risk |
| Medium | Important issue affecting correctness or reliability |
| Low | Minor issue or maintainability improvement |

## 4. Initial Issue Register

The following entries are carried over from `quality-audit.md`. They are audit findings and require investigation; they are not all confirmed runtime defects.

| Issue ID | Summary | Severity | Status | Related Audit |
|---|---|---|---|---|
| BUG-001 | Inconsistent identifier types across models | High | Open | AUD-001 |
| BUG-002 | Authentication rate limiting not identified | High | Open | AUD-002 |
| BUG-003 | Archived baby history accessibility | Medium | Open | AUD-003 |
| BUG-004 | Baby gender validation mismatch | Medium | Open | AUD-004 |
| BUG-005 | Feeding amount validation mismatch | Low | Open | AUD-005 |
| BUG-006 | OTP delivery failure handling | Medium | Open | AUD-006 |
| BUG-007 | Production environment validation | High | Open | AUD-007 |
| BUG-008 | Session restoration during network errors | Medium | Open | AUD-008 |
| BUG-009 | Sensitive authentication form state | Low | Open | AUD-009 |
| BUG-010 | Dedicated OTP hashing secret review | Medium | Open | AUD-010 |
| BUG-011 | Family membership model constraints | Medium | Open | AUD-011 |
| BUG-012 | Cross-family authorization test coverage | High | Open | AUD-012 |
| BUG-013 | Care-event update validation centralization | Low | Open | AUD-013 |
| BUG-014 | Email character encoding review | Low | Open | AUD-014 |
| BUG-015 | Google Sign-In import review | Low | Open | AUD-015 |

## 5. Issue Investigation Workflow

Every new issue should follow this workflow:

1. Identify and describe the observed behavior.
2. Record the affected module or component.
3. Assign severity and priority.
4. Reproduce the issue where possible.
5. Identify the root cause.
6. Implement a focused fix.
7. Execute relevant tests.
8. Record test evidence.
9. Mark the issue as verified and closed only after successful verification.

## 6. Issue Report Template

Use the following template when adding a new issue:

### [ISSUE-ID] — Short Description

- **Type:** Bug / Security / Data Integrity / Performance / Maintainability
- **Severity:** Critical / High / Medium / Low
- **Status:** Open
- **Affected component:**
- **Reported date:**

**Description**

Describe the observed or suspected problem.

**Steps to reproduce**

1. Step one
2. Step two
3. Step three

**Expected behavior**

Describe what should happen.

**Actual behavior**

Describe what actually happens. If not reproduced, state that clearly.

**Root cause**

Record the confirmed cause after investigation.

**Proposed resolution**

Describe the intended fix.

**Verification**

Record the tests performed and their results.

## 7. Resolution and Verification Rules

- Do not mark a finding as fixed merely because a code change was made.
- Do not close security findings without relevant verification.
- Link related test IDs from `test-cases.md`.
- Record relevant commits or pull requests when available.
- Avoid storing personal information, passwords, OTPs, tokens, or private production data.
- Keep deferred issues visible with a reason and review plan.

## 8. Current Limitations

- Initial entries are based on source-code review.
- Reproduction and root-cause analysis are pending for the listed findings.
- No claim is made that all entries are confirmed defects.
- No issue is marked as fixed, verified, or closed at this stage.

## 9. Change Log

| Date | Change |
|---|---|
| December 2026 | Initial issue tracking register created |
