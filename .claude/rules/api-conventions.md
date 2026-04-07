# API Conventions

Applies to: `backend/src/routes/**/*.ts`, `backend/src/controllers/**/*.ts`

## URL Structure
```
POST   /api/auth/login
GET    /api/users
GET    /api/users/:id
PUT    /api/users/:id
DELETE /api/users/:id
GET    /api/departments/:id/employees
POST   /api/payroll/:userId/process
```

## Authentication
- All routes except `/api/auth/*` and `/health` require `Authorization: Bearer <token>`
- JWT middleware attached at router level, not individual routes:
  ```ts
  router.use(authenticate);  // applies to all routes below
  ```

## Role Guards
- Use `authorize(...roles)` middleware after `authenticate`:
  ```ts
  router.delete('/:id', authenticate, authorize('ADMIN'), deleteUser);
  ```

## Validation
- All POST/PUT bodies validated with `express-validator` chains in the route file
- Run `validationResult(req)` at top of controller (or use a shared middleware)

## Pagination
- Query params: `?page=1&limit=20`
- Response includes: `{ data: [], pagination: { page, limit, total, totalPages } }`

## Error Codes
| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Validation error / Bad request |
| 401 | Not authenticated |
| 403 | Not authorized (wrong role) |
| 404 | Resource not found |
| 409 | Conflict (e.g. email already exists) |
| 500 | Internal server error |

## Swagger/OpenAPI
- JSDoc annotations on routes for Swagger UI at `/api-docs`
- Keep annotations up-to-date when adding/changing endpoints
