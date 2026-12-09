# BabyTrack — System Architecture

**Document Version:** 1.0  
**Document Status:** Initial Architecture Baseline  
**Project:** BabyTrack — Smart Baby Feeding & Care Management System

---

## 1. Architecture Overview

BabyTrack follows an **offline-first client-server architecture**.

The mobile application communicates with a backend REST API. Local data is stored in SQLite, while synchronized cloud data is stored in MongoDB Atlas.

The architecture is designed to support:

- Offline data creation and access.
- Synchronization between family members' devices.
- Secure family-level data sharing.
- Cross-platform mobile development.
- Separation of application, business, and data-access responsibilities.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Mobile Application | React Native, Expo |
| Programming Language | TypeScript |
| Navigation | Expo Router |
| Local Database | SQLite |
| Server State Management | TanStack Query |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| API Validation | Zod |
| Cloud Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | Google OpenID Connect |
| API Documentation | Swagger/OpenAPI |
| Testing | Jest/Vitest, Supertest |
| Version Control | Git and GitHub |

## 3. High-Level Architecture

The system consists of a mobile application, local database, synchronization engine, backend REST API, and cloud database.

**Diagram Required: High-Level System Architecture**

- **Suggested filename:** `system-architecture.drawio`
- **Diagram type:** Component / System Architecture Diagram
- **Show these components:**
  1. Parent / Caregiver
  2. React Native Mobile App
  3. Application UI
  4. Application Services
  5. SQLite Local Database
  6. Sync Engine
  7. REST API (HTTPS)
  8. Authentication Middleware
  9. Authorization Middleware
  10. Controllers
  11. Business Services
  12. MongoDB Atlas
  13. Other Family Member's Device

**Important:** Show the synchronization engine connecting the mobile application to the backend. Other family members' devices receive shared data through their own synchronization process; they do not connect directly to MongoDB.

## 4. Mobile Application Architecture

The mobile application is responsible for:

- User interface rendering.
- Baby profile selection.
- Feeding and care record creation.
- Local data persistence.
- Offline access.
- Synchronization management.
- Notification presentation.
- Language switching.

### 4.1. Local Data Flow

When a user creates a new feeding record, the application follows this process:

1. User creates a feeding record.
2. Application validates the input.
3. Record is saved in SQLite.
4. Record is marked as pending synchronization.
5. Sync Engine attempts to upload it.
6. Server validates and stores the record.
7. Local record is marked as synchronized.

**Diagram Required: Mobile Offline Data Flow**

- **Suggested filename:** `mobile-offline-data-flow.drawio`
- **Diagram type:** Activity Diagram / Process Flowchart
- **Show:** User input → Validation → SQLite storage → Pending sync → API upload → Server validation → Cloud storage → Local sync status update.
- Include an alternative path for when the device is offline or synchronization fails.

## 5. Backend Architecture

The backend will follow a layered architecture.

**Diagram Required: Backend Layered Architecture**

- **Suggested filename:** `backend-layered-architecture.drawio`
- **Diagram type:** Layered Architecture Diagram
- **Show the following flow:**

  HTTP Request → Routes → Authentication Middleware → Authorization Middleware → Controller → Service Layer → Validation and Business Rules → Model Layer → MongoDB → HTTP Response.

### 5.1. Layer Responsibilities

#### Routes

- Define API endpoints.
- Connect endpoints to middleware and controllers.

#### Middleware

- Validate authentication.
- Check family membership and permissions.
- Handle common request processing.

#### Controllers

- Receive HTTP requests.
- Call appropriate services.
- Return HTTP responses.

#### Services

- Implement business rules.
- Calculate summaries.
- Coordinate database operations.

#### Models

- Define database schemas.
- Define indexes and data relationships.

## 6. Database Architecture

The system will use two databases.

### 6.1. SQLite — Local Database

Responsibilities:

- Offline record storage.
- Local baby profiles and required cached data.
- Pending synchronization queue.
- Local synchronization status.

### 6.2. MongoDB Atlas — Cloud Database

Responsibilities:

- User accounts.
- Families and family memberships.
- Baby profiles.
- Feeding records.
- Care records.
- Reminders.
- Shared family data.

**Diagram Required: Database Architecture**

- **Suggested filename:** `database-architecture.drawio`
- **Diagram type:** Database Architecture Diagram
- **Show:**
  - Mobile application and its local SQLite database.
  - Backend REST API.
  - MongoDB Atlas cloud database.
  - Push and pull synchronization between the mobile application and backend.
  - Shared family data becoming available on other authorized devices.

## 7. Offline Synchronization Architecture

The application shall use a synchronization engine.

### 7.1. Push Synchronization

Uploads locally created or modified records to the backend.

### 7.2. Pull Synchronization

Downloads new or updated records from the backend.

### 7.3. Synchronization Rules

- Each local record receives a UUID.
- Server requests must be idempotent.
- Failed requests must be retryable.
- Duplicate records must be prevented.
- Conflicting edits must be detected.
- Deleted records must propagate using tombstones.
- Server authorization must be checked for every synchronized record.

**Diagram Required: Offline Synchronization Flow**

- **Suggested filename:** `offline-sync-flow.drawio`
- **Diagram type:** Activity Diagram / Sequence Diagram
- **Show:**
  - Local record creation.
  - Local database persistence.
  - Pending synchronization queue.
  - Network availability check.
  - Push synchronization.
  - Server-side validation and authorization.
  - Cloud database update.
  - Pull synchronization.
  - Local database update.
  - Retry and conflict-handling paths.

## 8. Security Architecture

- Google OpenID Connect authenticates users.
- Backend validates identity tokens.
- Backend verifies family membership.
- Baby records are accessible only to authorized family members.
- HTTPS is required for cloud communication.
- Sensitive tokens must use secure device storage.
- Mobile clients must never connect directly to MongoDB.

## 9. Date and Time Handling

- Store timestamps as UTC instants.
- Use the family's configured timezone for daily summaries.
- Initial default timezone: `Asia/Dhaka`.
- Date filtering must use correct local-day boundaries.

## 10. Architecture Principles

1. Offline-first operation.
2. Separation of concerns.
3. Server-side authorization.
4. Data integrity.
5. Idempotent synchronization.
6. Modular and maintainable code.
7. Secure family data sharing.
8. Cross-platform compatibility.

---

**End of Document**