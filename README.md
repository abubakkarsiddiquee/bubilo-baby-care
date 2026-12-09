# Bubilo

**Baby care, organized around your family.**

Bubilo is a cross-platform family baby-care tracking application designed to help parents and caregivers organize everyday baby-care activities in one shared place.

## Project Goals

- Track feeding sessions and feeding history.
- Record vomiting, urination and bowel movements.
- Manage diaper-change records.
- Support multiple baby profiles.
- Share baby-care records with authorized family members.
- Work offline and synchronize records when connectivity returns.
- Provide English and Bangla language support.
- Configure care reminders.

## Architecture

Bubilo follows an offline-first monorepo architecture.

| Component | Technology |
|---|---|
| Mobile | React Native, Expo, TypeScript |
| Backend | Node.js, Express.js, TypeScript |
| Database | MongoDB, Mongoose |
| Local storage | SQLite |
| Validation | Zod |
| API documentation | OpenAPI |
| Authentication | Google OpenID Connect |
| Testing | Jest/Vitest, Supertest |

## Repository Structure

```text
apps/mobile       Mobile application
services/api      Backend REST API
packages/shared   Shared types and validation
docs              Requirements and engineering documentation
```

## Development Status

The project is currently in its foundation and architecture stage. Features and services will be implemented incrementally.

## Documentation

- [Software Requirements Specification](docs/requirements/srs.md)
- [System Architecture](docs/architecture/system-architecture.md)

## Getting Started

Development setup instructions will be maintained as the mobile application and backend foundations are established.

## License

See [LICENSE](LICENSE).