# Software Requirements Specification (SRS)

**Software Requirements Specification (SRS)**

## BabyTrack --- Smart Baby Feeding & Care Management System

**Document Version:** 1.0\
**Status:** Initial Requirements Baseline\
**Platform:** Android and iOS\
**Languages:** English and Bangla\
**Prepared for:** BabyTrack Software Development Project

------------------------------------------------------------------------

# 1. Introduction

## 1.1 Purpose

BabyTrack is a cross-platform mobile application designed to help
parents and caregivers record, monitor, and manage their babies' daily
feeding and care activities.

The application will provide a centralized system for tracking feeding
sessions, milk consumption, vomiting, urination, bowel movements, diaper
changes, and configurable reminders.

The system will support multiple babies and shared family access,
allowing authorized family members to record and review baby-care
information from separate devices.

BabyTrack will follow an offline-first approach, allowing users to
create and access records without an active internet connection. Records
will synchronize with the cloud server when connectivity becomes
available.

This document defines the functional requirements, non-functional
requirements, system constraints, user roles, data requirements, and
acceptance criteria for BabyTrack.

## 1.2 Scope

BabyTrack will provide the following capabilities:

-   User registration and authentication using Google accounts.
-   Family creation and shared access.
-   Multiple baby profiles within a family.
-   Feeding activity tracking.
-   Milk preparation and actual consumption tracking.
-   Vomiting, urination, and bowel movement records.
-   Diaper change tracking.
-   Daily, weekly, and monthly summaries.
-   Historical records and filtering.
-   Configurable reminders.
-   Offline data entry and automatic synchronization.
-   English and Bangla language support.
-   CSV and PDF report export.

The application is intended for personal baby-care record management. It
is not a medical device and will not diagnose medical conditions or
prescribe feeding quantities.

## 1.3 Intended Users

  **User**        **Description**
  --------------- -------------------------------------------
  Father          Records and monitors baby-care activities
  Mother          Records and monitors baby-care activities
  Family Owner    Manages family settings and members
  Family Admin    Manages authorized family activities
  Family Member   Records and views permitted information
  Viewer          Views records without modifying them

## 1.4 Definitions and Acronyms

  **Term**        **Definition**
  --------------- ---------------------------------------------
  SRS             Software Requirements Specification
  API             Application Programming Interface
  UI              User Interface
  DB              Database
  CRUD            Create, Read, Update, Delete
  Offline-first   Application remains usable without internet
  Sync            Synchronization of local and cloud data
  UTC             Coordinated Universal Time
  UUID            Universally Unique Identifier
  EBM             Expressed Breast Milk
  FR              Functional Requirement
  NFR             Non-Functional Requirement

------------------------------------------------------------------------

# 2. Overall Description

## 2.1 Product Perspective

BabyTrack will use a client-server architecture with local data
persistence.

The mobile application will communicate with a backend REST API. The
backend will authenticate users, authorize family access, validate
requests, process business logic, and store synchronized data in
MongoDB.

The mobile application will maintain a local SQLite database for offline
operation.

### High-Level Architecture

Mobile Application (React Native) → Local Database (SQLite) →
Synchronization Engine → Backend REST API (Node.js and Express) →
Authentication and Authorization → Business Logic → MongoDB Atlas

## 2.2 Product Functions

The major functions of BabyTrack are:

1.  User authentication.
2.  Family and member management.
3.  Baby profile management.
4.  Feeding record management.
5.  Baby-care event management.
6.  Dashboard and analytics.
7.  Reminder management.
8.  Offline data management.
9.  Cloud synchronization.
10. Report generation.
11. Language localization.

## 2.3 User Classes and Permissions

  ------------------------------------------------------------------------------------
  **Function**          **Owner**   **Admin**          **Member**         **Viewer**
  --------------------- ----------- ------------------ ------------------ ------------
  View baby records     Yes         Yes                Yes                Yes

  Create records        Yes         Yes                Yes                No

  Edit records          Yes         Yes                Yes                No

  Delete/archive        Yes         Yes                Permission-based   No
  records                                                                 

  Create baby profiles  Yes         Yes                Permission-based   No

  Invite members        Yes         Permission-based   No                 No

  Manage family         Yes         Permission-based   No                 No
  settings                                                                
  ------------------------------------------------------------------------------------

The backend must enforce these permissions. Hiding a button in the
mobile application is not sufficient authorization.

## 2.4 Operating Environment

**Mobile application**

-   Android
-   iOS
-   React Native
-   Expo
-   TypeScript

**Backend**

-   Node.js
-   Express.js
-   TypeScript
-   REST API

**Database**

-   SQLite for local storage
-   MongoDB Atlas for cloud storage

**Additional technologies**

-   Google OpenID Connect for authentication
-   Zod for validation
-   TanStack Query for remote server-state management
-   Swagger/OpenAPI for API documentation

## 2.5 Design Constraints

1.  The application must support Android and iOS.
2.  The mobile application must not connect directly to MongoDB.
3.  All cloud operations must pass through the backend API.
4.  Authentication and authorization must be enforced server-side.
5.  Offline records must be stored locally before synchronization.
6.  The application must support multiple babies and multiple family
    members.
7.  All date-based summaries must respect the family's configured
    timezone.
8.  Feeding quantities must not be treated as universal medical
    recommendations.

## 2.6 Assumptions and Dependencies

-   Users have valid Google accounts.
-   Users may grant notification permissions.
-   Internet access is available for cloud synchronization.
-   MongoDB Atlas and backend hosting services are available.
-   Users are responsible for entering accurate care information.
-   Reminder schedules are configured by caregivers based on their own
    needs and, where appropriate, professional medical guidance.

------------------------------------------------------------------------

# 3. Functional Requirements

## 3.1 User Authentication

**FR-001:** The system shall allow users to authenticate using Google
accounts.

**FR-002:** The system shall identify users using a stable Google
account identifier.

**FR-003:** The system shall allow authenticated users to log out.

**FR-004:** The system shall maintain a user profile containing display
name, email, profile image, and preferred language.

**FR-005:** The system shall prevent unauthorized users from accessing
private family data.

## 3.2 Family Management

**FR-006:** The system shall allow an authenticated user to create a
family.

**FR-007:** The system shall allow a user to belong to multiple
families.

**FR-008:** The system shall allow a family to have multiple authorized
members.

**FR-009:** The system shall allow an authorized family owner or admin
to invite another user by email.

**FR-010:** The system shall allow invited users to accept or reject
invitations.

**FR-011:** The system shall support family member roles and
permissions.

**FR-012:** The system shall allow authorized members to view shared
baby-care records.

## 3.3 Baby Profile Management

**FR-013:** The system shall allow authorized family members to create
multiple baby profiles.

**FR-014:** Each baby profile shall contain a name and date of birth.

**FR-015:** The system may store an optional baby profile photo.

**FR-016:** The system shall allow authorized users to edit baby
information.

**FR-017:** The system shall allow authorized users to archive a baby
profile without deleting its historical records.

**FR-018:** The system shall allow users to switch between babies.

**FR-019:** The system shall ensure that records belonging to one baby
are not mixed with another baby's records.

## 3.4 Feeding Management

**FR-020:** The system shall allow users to create feeding records.

**FR-021:** The system shall support the following feeding types:

-   Formula milk
-   Expressed breast milk
-   Direct breastfeeding

**FR-022:** For formula and expressed breast milk, the system shall
record the prepared quantity in milliliters.

**FR-023:** The system shall record the actual consumed quantity in
milliliters when measurable.

**FR-024:** The system shall record feeding duration when applicable.

**FR-025:** For direct breastfeeding, the system shall support duration
and breast-side information without requiring a milliliter quantity.

**FR-026:** The system shall record the date and time of feeding.

**FR-027:** The system shall allow optional notes for each feeding
session.

**FR-028:** The system shall allow users to associate a vomiting event
with a feeding session.

**FR-029:** The system shall calculate total actual milk consumption for
a selected date using consumed quantities, not prepared quantities.

**FR-030:** The system shall display feeding history in chronological
order.

**FR-031:** The system shall allow authorized users to edit and delete
feeding records.

**FR-032:** The system shall permit feeding records at irregular
intervals without enforcing a fixed minimum interval.

## 3.5 Vomiting Management

**FR-033:** The system shall allow users to record vomiting events
independently of feeding records.

**FR-034:** Each vomiting record shall contain an occurrence date and
time.

**FR-035:** The system shall allow optional notes and an optional
relationship to a feeding record.

**FR-036:** The system shall display vomiting history for a selected
baby.

**FR-037:** The system shall allow authorized users to edit and delete
vomiting records.

## 3.6 Urination Management

**FR-038:** The system shall allow users to record urination events.

**FR-039:** Each urination record shall contain an occurrence date and
time.

**FR-040:** The system shall display daily urination history and counts.

**FR-041:** The system shall allow authorized users to edit and delete
urination records.

## 3.7 Bowel Movement Management

**FR-042:** The system shall allow users to record bowel movement
events.

**FR-043:** Each record shall contain an occurrence date and time.

**FR-044:** The system shall support optional stool color and
consistency observations.

**FR-045:** The system shall allow optional notes.

**FR-046:** The system shall display bowel movement history.

**FR-047:** The system shall allow authorized users to edit and delete
records.

## 3.8 Diaper Management

**FR-048:** The system shall allow users to record diaper changes.

**FR-049:** The system shall support the following diaper
classifications:

-   Wet
-   Dirty
-   Both wet and dirty
-   Dry

**FR-050:** The system shall record the date and time of each diaper
change.

**FR-051:** The system shall calculate the total number of diaper
changes for a selected date.

**FR-052:** A single diaper change containing both urine and stool shall
count as one diaper change, not two.

**FR-053:** The system may allow a diaper change to be associated with
related urination or bowel movement records.

**FR-054:** The system shall display diaper change history.

## 3.9 Dashboard and Reports

**FR-055:** The system shall provide a dashboard for each selected baby.

**FR-056:** The dashboard shall display feeding activity and actual milk
consumption for the selected day.

**FR-057:** The dashboard shall display vomiting, urination, bowel
movement, and diaper change summaries.

**FR-058:** The system shall allow users to view historical records by
date.

**FR-059:** The system shall support daily, weekly, and monthly
summaries.

**FR-060:** The system shall provide chronological activity history.

**FR-061:** The system shall allow users to filter records by event type
and date range.

**FR-062:** The system shall support CSV report export.

**FR-063:** The system shall support PDF report export.

## 3.10 Reminder Management

**FR-064:** The system shall allow authorized users to create reminders
for a selected baby.

**FR-065:** The system shall allow users to configure reminder titles,
intervals, schedules, and enabled status.

**FR-066:** The system shall allow users to edit, disable, and delete
reminders.

**FR-067:** The system shall support notification delivery when device
permissions and platform services allow it.

**FR-068:** Reminder schedules shall be configurable and shall not
impose a medically prescribed feeding interval.

## 3.11 Offline Functionality and Synchronization

**FR-069:** The system shall allow users to create baby-care records
without an internet connection.

**FR-070:** The system shall persist offline records in the local SQLite
database.

**FR-071:** The system shall identify records that are pending
synchronization.

**FR-072:** The system shall automatically attempt synchronization when
connectivity becomes available.

**FR-073:** The system shall prevent duplicate cloud records when
synchronization requests are retried.

**FR-074:** Each locally created record shall have a client-generated
unique identifier.

**FR-075:** The system shall provide synchronization status for local
records.

**FR-076:** The system shall retry failed synchronization operations
using a controlled retry strategy.

**FR-077:** The system shall preserve locally stored records during
temporary network or server failures.

**FR-078:** The system shall detect conflicting updates and apply a
defined conflict-resolution process.

**FR-079:** The system shall synchronize authorized family data across
different family members' devices.

## 3.12 Language Support

**FR-080:** The system shall support English and Bangla.

**FR-081:** The system shall allow users to switch application language.

**FR-082:** All application interface labels and messages shall use
localization resources.

**FR-083:** Language changes shall not modify stored baby-care records.

------------------------------------------------------------------------

# 4. Non-Functional Requirements

## 4.1 Performance

**NFR-001:** The dashboard should load within 2 seconds under defined
normal test conditions.

**NFR-002:** Creating a local record should complete within 1 second
under normal device conditions.

**NFR-003:** Historical records should use pagination or appropriate
loading strategies when necessary.

**NFR-004:** Database queries should use suitable indexes for common
access patterns.

These are performance targets that must be validated through testing.

## 4.2 Security and Privacy

**NFR-005:** All communication between mobile clients and the backend
shall use HTTPS.

**NFR-006:** The system shall not store Google account passwords.

**NFR-007:** The backend shall validate authentication tokens.

**NFR-008:** Every family-related API request shall verify the
authenticated user's membership and permissions.

**NFR-009:** The backend shall not trust family IDs or baby IDs supplied
by the client without authorization checks.

**NFR-010:** Private family data shall not be accessible to unauthorized
users.

**NFR-011:** Sensitive authentication tokens shall be stored using
appropriate secure device storage.

**NFR-012:** The application shall minimize collection of personal
information.

## 4.3 Reliability

**NFR-013:** The application shall preserve locally saved records during
temporary network failures.

**NFR-014:** Synchronization retries shall not create duplicate records.

**NFR-015:** The system shall provide clear feedback when
synchronization fails.

**NFR-016:** Records shall not be silently discarded because of
temporary connectivity problems.

## 4.4 Usability

**NFR-017:** Common baby-care activities should be recordable through a
simple and quick-entry interface.

**NFR-018:** The interface shall clearly distinguish prepared milk
quantity from consumed milk quantity.

**NFR-019:** The application shall provide clear visual feedback for
saved, pending, synchronized, and failed records.

**NFR-020:** The application shall support both English and Bangla
interfaces.

## 4.5 Maintainability

**NFR-021:** The application shall use TypeScript.

**NFR-022:** The backend shall follow a modular layered architecture.

**NFR-023:** API request data shall be validated before business logic
execution.

**NFR-024:** The project shall maintain automated tests for critical
business logic.

**NFR-025:** API documentation shall be maintained using
OpenAPI/Swagger.

## 4.6 Compatibility

**NFR-026:** The mobile application shall support Android and iOS
devices within the project's declared minimum OS versions.

**NFR-027:** The application shall handle different screen sizes.

## 4.7 Data Integrity

**NFR-028:** Feeding consumption summaries shall use actual consumed
quantities only.

**NFR-029:** A diaper change shall be counted once even if it contains
both urine and stool.

**NFR-030:** The system shall store event timestamps as UTC instants and
display date-based summaries using the family's configured timezone.

**NFR-031:** Records shall retain their association with the correct
baby and family.

**NFR-032:** Deleted synchronized records shall be handled using a
deletion marker or tombstone so that deletion can propagate to other
devices.

------------------------------------------------------------------------

# 5. Data Requirements

## 5.1 Main Data Entities

The system shall maintain the following logical entities:

  ---------------------------------------------------------------------------
  **Entity**          **Purpose**
  ------------------- -------------------------------------------------------
  Users               Stores user account information

  Families            Stores family information and settings

  FamilyMembers       Connects users with families and roles

  FamilyInvitations   Manages family invitations

  Babies              Stores baby profiles

  FeedingRecords      Stores feeding activities

  CareRecords         Stores vomiting, urination, bowel movement, and diaper
                      events

  Reminders           Stores configurable reminder schedules
  ---------------------------------------------------------------------------

## 5.2 Main Relationships

-   One User can belong to multiple Families.
-   One Family can contain multiple Users.
-   One Family can have multiple Babies.
-   One Baby can have multiple FeedingRecords.
-   One Baby can have multiple CareRecords.
-   One Baby can have multiple Reminders.
-   One User can create multiple feeding and care records.

The User--Family relationship shall be implemented through a
FamilyMembers association.

## 5.3 Data Storage Rules

1.  Feeding records shall be stored separately from baby profiles.
2.  Every record shall reference its family and baby.
3.  Every record shall identify the user who created it.
4.  Locally generated records shall have unique client identifiers.
5.  The system shall retain timestamps for creation and updates.
6.  Deleted records shall support synchronization across devices.
7.  Daily summaries shall use the family's timezone.

## 5.4 Example Feeding Record

``` json
{

  "clientRecordId": "generated-uuid",

  "familyId": "family-id",

  "babyId": "baby-id",

  "recordedBy": "user-id",

  "feedingType": "formula",

  "quantity": {

    "preparedMl": 90,

    "consumedMl": 60

  },

  "fedAt": "2026-12-03T10:30:00.000Z",

  "notes": "Feeding record example",

  "deletedAt": null

}
```

This example illustrates data structure only. It does not represent a
recommended feeding quantity.

------------------------------------------------------------------------

# 6. External Interface Requirements

## 6.1 User Interface

The mobile application shall provide the following major screens:

1.  Login screen.
2.  Family selection and creation screen.
3.  Baby profile creation screen.
4.  Baby dashboard.
5.  Add feeding screen.
6.  Add care event screen.
7.  Activity history screen.
8.  Reports screen.
9.  Reminder settings screen.
10. Family member management screen.
11. Application settings screen.

## 6.2 Software Interfaces

The mobile application shall communicate with the backend through REST
APIs using JSON.

The backend shall communicate with MongoDB through an appropriate
database driver or ODM.

## 6.3 Authentication Interface

Google OpenID Connect shall be used to authenticate users. The backend
shall validate identity tokens and identify users using the stable
Google subject identifier (`sub`).

## 6.4 API Versioning

The initial API base path shall be:

    /api/v1

------------------------------------------------------------------------

# 7. Initial API Requirements

  ----------------------------------------------------------------------------
  **Method**   **Endpoint**                        **Purpose**
  ------------ ----------------------------------- ---------------------------
  GET          /api/v1/auth/me                     Retrieve authenticated user

  POST         /api/v1/families                    Create family

  GET          /api/v1/families                    List user's families

  POST         /api/v1/families/:id/invitations    Invite family member

  POST         /api/v1/invitations/:token/accept   Accept invitation

  GET          /api/v1/families/:id/members        List family members

  POST         /api/v1/families/:id/babies         Create baby profile

  GET          /api/v1/families/:id/babies         List baby profiles

  PATCH        /api/v1/babies/:id                  Update baby profile

  POST         /api/v1/babies/:id/feedings         Create feeding record

  GET          /api/v1/babies/:id/feedings         Retrieve feeding records

  POST         /api/v1/babies/:id/care-events      Create care event

  GET          /api/v1/babies/:id/care-events      Retrieve care events

  GET          /api/v1/babies/:id/summary          Retrieve dashboard summary

  GET          /api/v1/babies/:id/reports          Retrieve report data

  POST         /api/v1/babies/:id/reminders        Create reminder

  POST         /api/v1/sync/push                   Upload local changes

  GET          /api/v1/sync/pull                   Download remote changes
  ----------------------------------------------------------------------------

All endpoints shall enforce authentication, authorization, validation,
and appropriate error handling.

------------------------------------------------------------------------

# 8. Acceptance Criteria

The following conditions shall be used to verify important requirements.

  ----------------------------------------------------------------------------
  **ID**   **Scenario**                    **Expected Result**
  -------- ------------------------------- -----------------------------------
  AC-001   User signs in with Google       User is authenticated

  AC-002   User creates two baby profiles  Both profiles are available

  AC-003   User records 90ml prepared and  Daily consumption increases by 60ml
           60ml consumed                   

  AC-004   User records another feeding    Record is accepted
           after 20 minutes                

  AC-005   Father and mother belong to the Authorized records synchronize
           same family                     between devices

  AC-006   User switches babies            Only the selected baby's records
                                           are shown

  AC-007   One diaper contains urine and   Diaper change count increases by
           stool                           one

  AC-008   User creates a record offline   Record is saved locally

  AC-009   Internet connection returns     Pending record synchronizes

  AC-010   Synchronization request is      No duplicate cloud record is
           retried                         created

  AC-011   Unauthorized user requests      Access is denied
           another family's data           

  AC-012   User changes language to Bangla Interface language changes

  AC-013   User exports a report           Valid CSV or PDF is generated

  AC-014   User disables a reminder        Disabled reminder is not scheduled
                                           for future delivery
  ----------------------------------------------------------------------------

------------------------------------------------------------------------

# 9. Testing Requirements

The following testing activities shall be performed:

## 9.1 Unit Testing

-   Feeding consumption calculations.
-   Date and timezone calculations.
-   Permission checks.
-   Record validation.
-   Synchronization identifier handling.

## 9.2 Integration Testing

-   Authentication and backend API integration.
-   MongoDB data operations.
-   Family membership authorization.
-   Offline-to-online synchronization.
-   Report generation.

## 9.3 Mobile Application Testing

-   Android device testing.
-   iOS device testing.
-   Offline record creation.
-   Language switching.
-   Notification permission handling.
-   Screen-size compatibility.

## 9.4 Security Testing

-   Unauthorized family access.
-   Unauthorized baby access.
-   Invalid authentication tokens.
-   Invalid request payloads.
-   Duplicate synchronization requests.

------------------------------------------------------------------------

# 10. Future Enhancements

The following features are outside the initial release scope and may be
considered later:

-   Growth tracking (weight, height, head circumference).
-   Vaccination schedules and records.
-   Medicine administration records.
-   Pediatrician appointment management.
-   Advanced charts and analytics.
-   Secure sharing of selected reports with healthcare professionals.
-   Additional languages.
-   More advanced multi-device synchronization.

Any health-related guidance feature would require separate clinical,
regulatory, and safety review.

------------------------------------------------------------------------

# 11. Release Scope

## Version 1.0 --- Initial Release

The first release shall prioritize:

1.  Google authentication.
2.  Family creation and member invitations.
3.  Multiple baby profiles.
4.  Feeding tracking.
5.  Vomiting, urination, bowel movement, and diaper tracking.
6.  Baby dashboard and history.
7.  Configurable reminders.
8.  Offline local storage.
9.  Cloud synchronization.
10. English and Bangla.
11. CSV and PDF reports.

## 11.1 Completion Criteria

Version 1.0 shall be considered ready for release when:

-   All critical functional requirements are implemented.
-   Core acceptance criteria pass.
-   Authentication and family-level authorization tests pass.
-   Offline records synchronize without duplication.
-   Android and iOS testing is completed.
-   Critical defects are resolved.
-   API and project documentation are updated.

------------------------------------------------------------------------

**End of Document**

**Document:** BabyTrack Software Requirements Specification\
**Version:** 1.0\
**Status:** Initial Requirements Baseline
