# Bubilo — Technical Quality Audit Report

**Project:** Bubilo  
**Audit Type:** Source Code and Architecture Review  
**Review Period:** December 2026  
**Status:** Findings identified; remediation and verification pending

---

## 1. Purpose

This document records the technical findings identified during a source-code review of the Bubilo application.

The purpose is to evaluate the current implementation, identify potential risks, and establish a prioritized remediation plan.

This report is based on the source files reviewed. It is not a formal penetration test, independent security assessment, or complete runtime validation.

## 2. Audit Scope

The review covered the following areas:

- Mobile application architecture and authentication integration
- Backend authentication and session management
- API routes, middleware, controllers, and services
- MongoDB models and shared validation schemas
- Family-based data access and authorization
- Feeding and care-event data handling
- Date and timezone handling
- Daily report PDF generation
- Project structure and development configuration

## 3. Areas Reviewed

| Area | Review status |
|---|---|
| Authentication and session management | Source reviewed |
| API authentication middleware | Source reviewed |
| Family authorization | Source reviewed |
| Baby profile operations | Source reviewed |
| Feeding operations | Source reviewed |
| Care-event operations | Source reviewed |
| MongoDB model consistency | Source reviewed |
| Shared validation schemas | Source reviewed |
| Timezone handling | Source reviewed |
| PDF report export | User-reported runtime verification |
| Offline synchronization | Not fully verified |
| Automated test coverage | Not fully verified |
| Production deployment security | Not fully verified |

## 4. Findings Summary

| ID | Finding | Severity | Status |
|---|---|---|---|
| AUD-001 | Inconsistent identifier types across related models | High | Open |
| AUD-002 | Authentication endpoints lack visible rate limiting | High | Open |
| AUD-003 | Archived baby history may become inaccessible | Medium | Open |
| AUD-004 | Baby gender validation differs between Zod and Mongoose | Medium | Open |
| AUD-005 | Feeding amount validation differs between Zod and Mongoose | Low | Open |
| AUD-006 | OTP delivery failure may invalidate a previously issued OTP | Medium | Open |
| AUD-007 | Production environment validation needs strengthening | High | Open |
| AUD-008 | Authentication session restoration needs network-error handling review | Medium | Open |
| AUD-009 | Authentication navigation may retain sensitive form state | Low | Open |
| AUD-010 | Dedicated OTP hashing secret should be considered | Medium | Open |
| AUD-011 | Family membership design needs review before invitation support | Medium | Open |
| AUD-012 | Cross-family authorization needs automated integration tests | High | Pending verification |
| AUD-013 | Care-event update validation should be centralized | Low | Open |
| AUD-014 | Email footer may contain incorrect character encoding | Low | Open |
| AUD-015 | Google Sign-In module loading contains a potentially unnecessary static import | Low | Open |

Severity indicates the potential impact and priority for investigation. It does not mean that an exploit or production incident has been confirmed.

## 5. Detailed Findings

### AUD-001 — Inconsistent Identifier Types

**Severity:** High  
**Status:** Open

Related MongoDB models use a mixture of String and ObjectId representations for family and user references. Baby, feeding, and care-event relationships also need a consistent identifier strategy.

**Risk:**
- Inconsistent data relationships
- Additional casting and validation complexity
- Potential query and migration errors

**Recommended action:**
- Establish a consistent ObjectId strategy.
- Review all related models, schemas, services, and API contracts.
- Prepare a backward-compatible data migration.
- Verify existing records before changing persistence types.

**Verification criteria:**
- Related references use the agreed identifier format.
- Existing records remain accessible.
- CRUD and authorization tests pass.

### AUD-002 — Authentication Rate Limiting

**Severity:** High  
**Status:** Open

No endpoint-specific rate-limiting middleware was identified in the reviewed authentication routes.

**Risk:**
- Repeated login attempts
- OTP abuse
- Password-reset request abuse
- Increased exposure to automated attacks

**Recommended action:**
- Introduce appropriate rate limits for login, registration, OTP verification, OTP resend, and password-reset endpoints.
- Consider IP-based and account-based restrictions.
- Return consistent, safe error responses.

**Verification criteria:**
- Rate limits activate at configured thresholds.
- Legitimate users can recover after the cooldown.
- Rate limits work correctly behind the production proxy.

### AUD-003 — Archived Baby History Accessibility

**Severity:** Medium  
**Status:** Open

The reviewed queries exclude archived baby profiles. Feeding and care-event services also appear to require a non-archived baby.

**Risk:**
- Historical feeding and care records may become inaccessible after archiving a baby.

**Recommended action:**
- Separate profile visibility from historical record access.
- Preserve family authorization when accessing archived records.
- Define whether archived profiles are read-only.

**Verification criteria:**
- Archived profiles are excluded from active profile lists.
- Authorized family members can still access historical records.
- Unauthorized family members cannot access those records.

### AUD-004 — Baby Gender Schema Mismatch

**Severity:** Medium  
**Status:** Open

The Mongoose model accepts `male`, `female`, and `other`, while the reviewed Zod schema accepts only `male` and `female`.

**Recommended action:**
- Agree on the supported gender values.
- Align API validation, shared types, and persistence rules.

**Verification criteria:**
- All layers accept and reject the same values.

### AUD-005 — Feeding Amount Validation Mismatch

**Severity:** Low  
**Status:** Open

The reviewed Mongoose model sets a minimum amount of 0.1 ml, while the Zod schema accepts any positive number.

**Recommended action:**
- Define a consistent minimum feeding amount.
- Align API and database validation.

**Verification criteria:**
- Boundary-value tests produce consistent results.

### AUD-006 — OTP Delivery Failure Handling

**Severity:** Medium  
**Status:** Open

The reviewed OTP flow stores a newly generated OTP before email delivery is confirmed.

**Risk:**
- A delivery failure may invalidate an earlier usable OTP.

**Recommended action:**
- Review OTP issuance and delivery sequencing.
- Define safe recovery behavior when email delivery fails.
- Avoid exposing OTP values in logs.

**Verification criteria:**
- Failed delivery does not leave the user in an unrecoverable verification state.

### AUD-007 — Production Environment Validation

**Severity:** High  
**Status:** Open

The reviewed environment configuration does not establish sufficiently strict production-only validation for all security-sensitive settings.

**Recommended action:**
- Require production secrets and valid configuration.
- Reject insecure defaults in production.
- Validate CORS, database, JWT, Google OAuth, and email configuration.
- Never commit real credentials or `.env` files.

**Verification criteria:**
- Production startup fails safely when required configuration is missing or invalid.

### AUD-008 — Session Restoration on Network Errors

**Severity:** Medium  
**Status:** Open

The reviewed authentication provider may retain tokens after a temporary network error while leaving the user unauthenticated in application state.

**Recommended action:**
- Distinguish temporary network failure from invalid or expired credentials.
- Define a safe session restoration state.
- Avoid unnecessary logout during temporary connectivity problems.

**Verification criteria:**
- Temporary network failures do not incorrectly destroy valid sessions.
- Invalid credentials are handled safely.

### AUD-009 — Sensitive Authentication Form State

**Severity:** Low  
**Status:** Open

Navigation between sign-in, OTP verification, and password-reset screens may retain old form values.

**Recommended action:**
- Clear sensitive form state when leaving relevant screens.
- Avoid retaining passwords and OTPs longer than necessary.

**Verification criteria:**
- Returning to a form does not expose stale passwords or OTP values.

### AUD-010 — Dedicated OTP Hashing Secret

**Severity:** Medium  
**Status:** Open

The reviewed implementation uses the access-token secret for OTP hashing.

**Recommended action:**
- Evaluate a dedicated OTP hashing secret.
- Define secret rotation and environment requirements.

**Verification criteria:**
- OTP hashing is independent of access-token signing configuration.

### AUD-011 — Family Membership Design

**Severity:** Medium  
**Status:** Open

The reviewed membership model uses a unique user reference, which may restrict a user to one membership record.

**Recommended action:**
- Define the expected multiple-family and invitation behavior.
- Review uniqueness constraints, membership status, and historical membership handling before implementing invitations.

**Verification criteria:**
- The data model supports the approved family membership requirements.

### AUD-012 — Cross-Family Authorization Tests

**Severity:** High  
**Status:** Pending verification

The reviewed service methods include family-scoped access checks. However, automated cross-family authorization tests were not established by the source review.

**Recommended action:**
- Add integration tests using two independent families.
- Test access to baby profiles, feeding records, and care events across family boundaries.

**Verification criteria:**
- A user from one family cannot read, modify, or delete another family's data.

### AUD-013 — Care-Event Update Validation

**Severity:** Low  
**Status:** Open

Care-event update validation is partly handled in the controller rather than being fully centralized in the shared validation layer.

**Recommended action:**
- Consolidate cross-field validation rules.
- Keep create and update behavior consistent.

**Verification criteria:**
- Invalid event combinations are rejected consistently.

### AUD-014 — Email Character Encoding

**Severity:** Low  
**Status:** Open

The reviewed email footer contains a potentially malformed em dash character.

**Recommended action:**
- Verify source file encoding and email content.
- Ensure UTF-8 is used consistently.

**Verification criteria:**
- Delivered emails display the intended footer correctly.

### AUD-015 — Google Sign-In Import

**Severity:** Low  
**Status:** Open

The reviewed mobile authentication service contains a static Google Sign-In import alongside dynamic module loading.

**Recommended action:**
- Review whether the static import is necessary.
- Remove it only after confirming that no other code path depends on it.

**Verification criteria:**
- Authentication builds and Google Sign-In works on supported platforms.

## 6. Positive Observations

The reviewed implementation already includes several useful security and engineering practices:

- Password hashing using bcrypt.
- Email OTP verification and password-reset flows.
- OTP expiry, attempt limits, and resend cooldown.
- Refresh-token rotation and hashed refresh-token storage.
- JWT issuer and audience verification.
- Google ID token verification against configured audiences.
- Family-scoped data access checks in reviewed service methods.
- Request validation using Zod.
- Device timezone-aware date-range handling.
- Daily PDF report export.

These observations are limited to the reviewed source and available user-reported runtime checks.

## 7. Remediation Priority

### Priority 1 — Security and consistency
1. Standardize identifier types with a migration plan.
2. Add authentication rate limiting.
3. Strengthen production environment validation.
4. Implement cross-family authorization tests.
5. Improve OTP delivery failure handling.

### Priority 2 — Data integrity
1. Preserve archived baby history access.
2. Align baby gender validation.
3. Align feeding amount validation.
4. Review family membership constraints.
5. Centralize care-event validation.

### Priority 3 — Authentication quality
1. Improve session restoration behavior.
2. Clear sensitive form state.
3. Review OTP hashing secret management.
4. Verify Google Sign-In module loading.

### Priority 4 — Production readiness
1. Complete automated tests.
2. Verify offline synchronization.
3. Add deployment and operational checks.
4. Review email delivery and encoding.

## 8. Audit Limitations

This review does not establish that the application is free from vulnerabilities.

The following activities have not been confirmed as completed:

- Formal penetration testing
- Dependency vulnerability assessment
- Load and stress testing
- Full end-to-end mobile testing
- Complete automated integration test execution
- Production infrastructure review
- Backup and disaster-recovery verification

Findings should be updated only after implementation and verification.

## 9. Change Log

| Date | Change |
|---|---|
| December 2026 | Initial source-code audit report created |
