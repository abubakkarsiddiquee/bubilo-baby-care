# Bubilo — Test Cases

**Project:** Bubilo  
**Document Type:** Test Case Specification  
**Version:** 1.0  
**Created:** December 2026  
**Status:** Proposed — Execution Pending

---

## 1. Purpose

This document defines test scenarios for verifying Bubilo's mobile application, backend API, authentication, database operations, and family data isolation.

All test cases begin with the status `NOT RUN`. A test must only be marked `PASS` or `FAIL` after actual execution and verification.

## 2. Test Environment

| Item | Configuration |
|---|---|
| Mobile application | Expo React Native |
| Backend | Node.js / Express / TypeScript |
| Database | MongoDB |
| API testing | Automated tests / Postman |
| Mobile testing | Expo Go or development build |
| Test accounts | Dedicated test accounts |
| Database | Isolated test database |

Actual environment versions and configuration should be recorded during execution.

## 3. Status Definitions

| Status | Meaning |
|---|---|
| NOT RUN | Test has not been executed |
| PASS | Actual result matches expected result |
| FAIL | Actual result does not match expected result |
| BLOCKED | Test cannot be executed due to a dependency or environment issue |
| PASS* | User-reported manual verification; formal evidence is not archived |

## 4. Authentication Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| AUTH-001 | Register with valid email and password | Registration succeeds and verification process starts | NOT RUN |
| AUTH-002 | Register with an already registered email | Registration is rejected safely | NOT RUN |
| AUTH-003 | Register with invalid email format | Validation error is returned | NOT RUN |
| AUTH-004 | Register with a weak password | Password validation rejects the request | NOT RUN |
| AUTH-005 | Verify account using a valid OTP | Email becomes verified | NOT RUN |
| AUTH-006 | Verify account using an incorrect OTP | Verification is rejected | NOT RUN |
| AUTH-007 | Verify account using an expired OTP | Verification is rejected | NOT RUN |
| AUTH-008 | Exceed the allowed OTP attempts | Further attempts are restricted | NOT RUN |
| AUTH-009 | Request OTP resend within cooldown | Resend request is restricted | NOT RUN |
| AUTH-010 | Login with valid verified credentials | Authentication succeeds | NOT RUN |
| AUTH-011 | Login with an incorrect password | Authentication is rejected | NOT RUN |
| AUTH-012 | Login with an unverified account | Login is rejected according to policy | NOT RUN |
| AUTH-013 | Request password reset for a registered email | Safe reset response is returned | NOT RUN |
| AUTH-014 | Reset password using a valid OTP | Password is updated successfully | NOT RUN |
| AUTH-015 | Reset password using an invalid or expired OTP | Password reset is rejected | NOT RUN |
| AUTH-016 | Login using the new password | Authentication succeeds | NOT RUN |
| AUTH-017 | Refresh using a valid refresh token | New access and refresh tokens are issued | NOT RUN |
| AUTH-018 | Reuse a revoked refresh token | Refresh request is rejected | NOT RUN |
| AUTH-019 | Logout using an authenticated session | Session is revoked | NOT RUN |
| AUTH-020 | Sign in using a valid Google account | Google authentication succeeds | NOT RUN |
| AUTH-021 | Sign in using an invalid Google ID token | Authentication is rejected | NOT RUN |

## 5. Session and Authorization Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| SEC-001 | Access a protected endpoint without a token | Request is rejected | NOT RUN |
| SEC-002 | Access a protected endpoint with an invalid token | Request is rejected | NOT RUN |
| SEC-003 | Access a protected endpoint with an expired token | Request is rejected or valid refresh flow is required | NOT RUN |
| SEC-004 | Access a family endpoint without active membership | Request is rejected | NOT RUN |
| SEC-005 | User A accesses User B's baby profile | Access is denied | NOT RUN |
| SEC-006 | User A reads User B's feeding record | Access is denied | NOT RUN |
| SEC-007 | User A updates User B's feeding record | Update is denied | NOT RUN |
| SEC-008 | User A deletes User B's feeding record | Deletion is denied | NOT RUN |
| SEC-009 | User A accesses User B's care event | Access is denied | NOT RUN |
| SEC-010 | User A modifies User B's care event | Modification is denied | NOT RUN |
| SEC-011 | Repeated authentication requests exceed configured limits | Requests are rate limited | NOT RUN |

## 6. Baby Profile Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| BABY-001 | Create a baby profile with valid information | Profile is created | NOT RUN |
| BABY-002 | Create a profile with an empty name | Validation error is returned | NOT RUN |
| BABY-003 | Create a profile with an invalid date of birth | Validation error is returned | NOT RUN |
| BABY-004 | Create a profile with an invalid birth weight | Validation error is returned | NOT RUN |
| BABY-005 | Create a profile with an unsupported gender value | Validation behavior matches the agreed schema | NOT RUN |
| BABY-006 | Retrieve an existing baby profile | Correct profile is returned | NOT RUN |
| BABY-007 | Update an existing baby profile | Updated information is persisted | NOT RUN |
| BABY-008 | Update a profile with invalid information | Update is rejected | NOT RUN |
| BABY-009 | Archive an existing baby profile | Profile is archived | NOT RUN |
| BABY-010 | Retrieve active baby profiles | Archived profiles are excluded | NOT RUN |
| BABY-011 | Access archived baby's historical records | Authorized history remains accessible according to policy | NOT RUN |

## 7. Feeding Tracker Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| FEED-001 | Add a feeding record with valid information | Record is saved | NOT RUN |
| FEED-002 | Add a feeding record with a valid amount | Amount is saved correctly | NOT RUN |
| FEED-003 | Add a feeding record with a negative amount | Validation error is returned | NOT RUN |
| FEED-004 | Add a feeding record with an amount above the allowed maximum | Validation error is returned | NOT RUN |
| FEED-005 | Add a feeding record with an invalid feeding type | Validation error is returned | NOT RUN |
| FEED-006 | Retrieve feeding records for a baby and date | Correct records are returned | NOT RUN |
| FEED-007 | Update an existing feeding record | Updated information is persisted | NOT RUN |
| FEED-008 | Delete an existing feeding record | Record is deleted or removed according to API behavior | NOT RUN |
| FEED-009 | Access a feeding record belonging to another family | Access is denied | NOT RUN |
| FEED-010 | Retrieve daily feeding summary | Count and total amount are accurate | NOT RUN |

## 8. Care Tracker Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| CARE-001 | Add a valid vomiting event | Event is saved | NOT RUN |
| CARE-002 | Add a valid urination event | Event is saved | NOT RUN |
| CARE-003 | Add a valid bowel movement event | Event is saved | NOT RUN |
| CARE-004 | Add a diaper event with urine selected | Event is saved correctly | NOT RUN |
| CARE-005 | Add a diaper event with stool selected | Event is saved correctly | NOT RUN |
| CARE-006 | Add a diaper event without required urine or stool information | Validation error is returned | NOT RUN |
| CARE-007 | Add a non-diaper event with diaper-only fields | Validation error is returned | NOT RUN |
| CARE-008 | Update an existing care event | Updated information is persisted | NOT RUN |
| CARE-009 | Delete an existing care event | Event is deleted or removed according to API behavior | NOT RUN |
| CARE-010 | Retrieve care events for a baby and date | Correct events are returned | NOT RUN |
| CARE-011 | Access another family's care event | Access is denied | NOT RUN |

## 9. History and Timezone Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| HIST-001 | Open history for a date containing records | Correct daily records are displayed | NOT RUN |
| HIST-002 | Open history for a date without records | Appropriate empty state is displayed | NOT RUN |
| HIST-003 | Retrieve records around local midnight | Records appear under the correct local date | NOT RUN |
| HIST-004 | Retrieve records using a different valid timezone | Date boundaries reflect the requested timezone | NOT RUN |
| HIST-005 | Request history using an invalid timezone | Request is handled safely | NOT RUN |
| HIST-006 | Navigate between calendar dates | Records update for the selected date | NOT RUN |
| HIST-007 | View historical records for an archived baby | Access follows the approved archive policy | NOT RUN |

## 10. PDF Export Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| PDF-001 | Export a daily report containing records | PDF is generated | NOT RUN |
| PDF-002 | Export a daily report without records | Valid empty-day report or appropriate message is produced | NOT RUN |
| PDF-003 | Verify baby name and report date | Correct information appears in the report | NOT RUN |
| PDF-004 | Verify feeding summary | Feeding count and total amount match source records | NOT RUN |
| PDF-005 | Verify care-event summary | Care-event information matches source records | NOT RUN |
| PDF-006 | Save PDF on Android | PDF is saved successfully through the supported flow | PASS* |
| PDF-007 | Share PDF on a supported platform | System sharing flow opens successfully | PASS* |
| PDF-008 | Export report containing non-English text | Text renders correctly | NOT RUN |

## 11. Mobile Application Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| MOB-001 | Open the application | Application starts without a fatal error | NOT RUN |
| MOB-002 | Navigate between Home, Feeding, Care, and History | Correct screens are displayed | NOT RUN |
| MOB-003 | Submit an incomplete form | Required-field validation is displayed | NOT RUN |
| MOB-004 | Submit a valid form | Operation completes and UI updates | NOT RUN |
| MOB-005 | Load a screen while the API is unavailable | Appropriate error or retry state is displayed | NOT RUN |
| MOB-006 | Load a screen with no records | Appropriate empty state is displayed | NOT RUN |
| MOB-007 | Navigate away from and return to an authentication form | Sensitive values are not unintentionally retained | NOT RUN |
| MOB-008 | Use the application with temporary network loss | Behavior follows the implemented offline policy | NOT RUN |

## 12. Data Integrity Tests

| Test ID | Test Scenario | Expected Result | Status |
|---|---|---|---|
| DATA-001 | Create a record referencing a nonexistent baby | Request is rejected | NOT RUN |
| DATA-002 | Create a record referencing another family's baby | Request is rejected | NOT RUN |
| DATA-003 | Submit an invalid MongoDB identifier | Safe validation error is returned | NOT RUN |
| DATA-004 | Update a record with invalid fields | Invalid data is not persisted | NOT RUN |
| DATA-005 | Verify records after application restart | Persisted data remains available | NOT RUN |
| DATA-006 | Verify related records after baby archival | Data follows the approved retention policy | NOT RUN |

## 13. Execution Record

Detailed execution information must be recorded in `test-results.md`.

For every executed test, record:

- Test ID
- Execution date
- Build or commit reference
- Test environment
- Actual result
- Status
- Evidence or defect reference

## 14. Notes and Limitations

- These test cases are proposed specifications, not evidence of completed testing.
- Some tests depend on features or policies that are not yet implemented.
- Google Sign-In requires valid test credentials and provider configuration.
- Offline behavior must be tested against the actual synchronization implementation.
- Archived-history tests depend on the final archival policy.
- Security tests must use isolated test accounts and databases.

## 15. Change Log

| Date | Change |
|---|---|
| December 2026 | Initial test case specification created |
