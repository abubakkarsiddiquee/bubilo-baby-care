# Bubilo — Software Test Strategy

**Project:** Bubilo  
**Document Type:** Test Strategy  
**Version:** 1.0  
**Created:** December 2026  
**Status:** Proposed

---

## 1. Purpose

This document defines the testing approach for Bubilo, a family-oriented baby care tracking application.

The objective is to verify that the mobile application, backend API, database, and supporting services behave correctly, securely, and consistently.

Testing will be performed incrementally as features are implemented and defects are resolved.

## 2. Testing Objectives

The testing process aims to:

- Verify functional requirements.
- Validate API request and response behavior.
- Protect family-specific user data.
- Verify authentication and session management.
- Ensure data integrity across application layers.
- Validate date and timezone behavior.
- Verify PDF report generation.
- Identify regressions after code changes.
- Establish confidence before releases.

## 3. Testing Scope

### 3.1 In Scope

| Area | Testing focus |
|---|---|
| Authentication | Registration, login, OTP, password reset, Google Sign-In |
| Session Management | Access tokens, refresh tokens, logout, session expiry |
| Baby Profiles | Create, read, update, archive |
| Feeding Tracker | Create, read, update, delete feeding records |
| Care Tracker | Urination, bowel movement, vomiting, diaper events |
| History | Daily history, date filtering, historical records |
| PDF Export | Report content, file generation, save and share |
| Family Authorization | Access isolation between families |
| API Validation | Invalid input, missing fields, boundary values |
| Timezone | Local date boundaries and UTC conversion |
| Mobile UI | Navigation, forms, loading and error states |

### 3.2 Out of Scope for Initial Testing

The following require separate planning or infrastructure:

- Large-scale load and stress testing
- Formal penetration testing
- Independent security certification
- Production disaster-recovery testing
- App-store release validation
- Full offline synchronization conflict testing until synchronization is implemented

## 4. Testing Levels

### 4.1 Unit Testing

Tests individual functions, services, utilities, and validation rules in isolation.

Examples:
- Date-range calculation
- Input validation
- Token utility behavior
- Feeding amount validation
- Care-event validation

### 4.2 Integration Testing

Tests interactions between application components and external dependencies.

Examples:
- API controller and service integration
- MongoDB persistence
- Authentication middleware
- Family authorization middleware
- Email OTP workflow
- PDF export integration

### 4.3 API Testing

Verifies backend endpoints using automated tests and, where useful, Postman.

Tests include:
- Successful requests
- Invalid requests
- Unauthorized requests
- Forbidden cross-family requests
- Missing resources
- Invalid identifiers
- Boundary conditions

### 4.4 Mobile Component Testing

Verifies individual mobile components and user interactions.

Examples:
- Form validation
- Button interactions
- Navigation behavior
- Empty states
- Loading states
- Error messages

### 4.5 End-to-End Testing

Verifies complete user journeys across the mobile application and backend.

Examples:
- Register, verify email, and sign in.
- Create a baby profile and add feeding records.
- Record care events and view daily history.
- Export and share a daily PDF report.

## 5. Testing Tools

| Tool | Intended use |
|---|---|
| Jest | Unit and integration testing |
| Supertest | Backend HTTP endpoint testing |
| React Native Testing Library | Mobile component testing |
| Postman | Manual API testing |
| MongoDB | Database integration testing |
| TypeScript Compiler | Static type checking |
| GitHub Actions | Automated CI checks |
| Expo / Expo Go | Mobile runtime verification |

Tool availability and configuration must be verified before test execution.

## 6. Test Environments

### Local Development
- Developer machine
- Local application and API configuration
- Dedicated development database
- Test credentials and test accounts

### Continuous Integration
- GitHub Actions
- Automated type checking
- Automated unit and integration tests
- Build and validation checks

### Staging
- Production-like configuration
- Separate database
- Test email configuration
- Test accounts and sample records

### Production
- Real user data
- Production secrets
- Monitoring and operational safeguards

Production data must not be used for destructive testing.

## 7. Test Data Management

Testing must use isolated test accounts and test records.

Guidelines:

- Do not use real baby or family information in public test fixtures.
- Do not commit passwords, OTPs, access tokens, refresh tokens, or API secrets.
- Use a separate test database.
- Keep test data reproducible.
- Clean up test records safely after execution.
- Preserve existing user data during migrations.
- Use separate family accounts when testing authorization boundaries.

## 8. Security Testing Approach

Security-related tests must include:

- Missing or invalid access token.
- Expired access token.
- Invalid refresh token.
- Reused or revoked refresh token.
- Incorrect password.
- Unverified email access.
- OTP expiry and attempt limits.
- Repeated authentication requests.
- Cross-family resource access.
- Unauthorized update and deletion attempts.
- Input validation and malformed identifiers.

A passing automated security test does not replace a formal penetration test.

## 9. Regression Testing

After a bug fix or feature change, relevant existing tests must be executed again.

Regression testing should prioritize:

- Authentication and session management
- Family data isolation
- Baby profile operations
- Feeding and care-event operations
- History and date filtering
- PDF export

Changes to shared schemas or database models require checks across all dependent application layers.

## 10. Entry Criteria

Testing may begin when:

- The feature implementation is available.
- Required dependencies are installed.
- Test environment configuration is available.
- Test data can be created safely.
- The expected behavior is documented.

## 11. Exit Criteria

A feature may be considered ready for release when:

- Required test cases have been executed.
- Critical and high-severity defects are resolved or formally accepted.
- Relevant regression tests pass.
- Type checking passes.
- No known cross-family authorization failure remains.
- Required runtime verification is completed.
- Test results are documented.

Unexecuted tests must not be reported as passed.

## 12. Defect Severity

| Severity | Definition |
|---|---|
| Critical | Data breach, major security compromise, or severe data loss |
| High | Core functionality unavailable or serious authorization failure |
| Medium | Important functionality incorrect with a workaround available |
| Low | Minor issue with limited impact |

## 13. Test Reporting

Test execution results will be recorded in:

- `test-cases.md`
- `test-results.md`
- `bug-tracking.md`

Each executed test should include:

- Test ID
- Execution date
- Environment
- Test input or scenario
- Expected result
- Actual result
- Status: PASS / FAIL / BLOCKED / NOT RUN
- Evidence or related defect ID

## 14. Current Testing Status

This document defines the proposed strategy. It does not claim that all listed tests have been implemented or executed.

The actual test coverage and execution status will be updated as the project progresses.

## 15. Change Log

| Date | Change |
|---|---|
| December 2026 | Initial test strategy created |
