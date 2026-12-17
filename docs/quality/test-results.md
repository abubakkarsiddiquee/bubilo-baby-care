# Bubilo — Test Execution Results

**Project:** Bubilo  
**Document Type:** Test Execution Report  
**Version:** 1.0  
**Reporting Period:** December 2026  
**Status:** Initial execution record

---

## 1. Purpose

This document records the results of tests actually performed on Bubilo.

It distinguishes between verified execution, user-reported manual verification, and tests that have not yet been executed.

## 2. Execution Summary

| Category | Result |
|---|---|
| Total specified test cases | Refer to `test-cases.md` |
| Independently evidenced automated tests | Not yet recorded |
| User-reported manual verifications | 2 |
| Failed tests | None recorded |
| Blocked tests | Not yet recorded |
| Tests pending execution | 91 (including tests not yet executed) |

This report does not claim complete test coverage.

## 3. Recorded Manual Test Results

### PDF-006 — Save PDF on Android

**Status:** PASS*  
**Test type:** Manual  
**Platform:** Android  
**Result:** The user reported successfully saving the generated PDF through the Android save flow.

**Evidence:** Successful behavior was confirmed during project development. No screenshot, video, or formal test log is currently attached to this report.

### PDF-007 — Share PDF

**Status:** PASS*  
**Test type:** Manual  
**Platform:** Android  
**Result:** The user reported successfully using the PDF sharing flow.

**Evidence:** Successful behavior was confirmed during project development. No screenshot, video, or formal test log is currently attached to this report.

`PASS*` means the result is based on user-reported manual verification, not an independently archived test artifact.

## 4. Automated Test Execution

No automated test execution results have been formally recorded in this document yet.

The following areas require automated test coverage:

- Authentication and session management
- Family authorization
- Baby profile CRUD
- Feeding record CRUD
- Care-event CRUD
- Input validation
- Timezone and date-range behavior
- Data integrity

Results must only be added after the corresponding tests have actually run.

## 5. Pending Manual Verification

The following areas require additional runtime verification:

- Registration and email OTP flow
- Login and logout
- Password reset
- Google Sign-In
- Baby profile CRUD
- Feeding tracker operations
- Care tracker operations
- Daily history and timezone boundaries
- Archived baby history access
- PDF content accuracy
- Mobile error and empty states
- Network interruption behavior

## 6. Execution Evidence Policy

For future test executions, retain appropriate evidence where practical:

- Test command and terminal output
- Relevant test report
- Screenshots or recordings for UI tests
- Build or commit identifier
- Test environment and platform
- Related defect ID

Do not include real user credentials, OTPs, access tokens, or private baby information in public evidence.

## 7. Result Update Rules

- Mark `PASS` only after the expected behavior is verified.
- Mark `FAIL` when actual behavior differs from the expected result.
- Mark `BLOCKED` when execution cannot proceed.
- Keep unexecuted tests as `NOT RUN`.
- Re-run affected regression tests after a fix.
- Update this document whenever meaningful test execution occurs.

## 8. Current Limitations

- This is an initial execution record, not a complete QA report.
- Two PDF-related results are based on user-reported manual verification.
- No automated test report has been archived here.
- No formal penetration test has been performed.
- No production environment test results are recorded.

## 9. Change Log

| Date | Change |
|---|---|
| December 2026 | Initial test execution report created |
