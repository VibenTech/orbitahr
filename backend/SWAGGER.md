# WorkSyncPro API Documentation

## Swagger UI Access

The WorkSyncPro API documentation is available through Swagger UI at:

**Development:** http://localhost:3001/api-docs

## Features

- **Interactive API Documentation**: Test API endpoints directly from the browser
- **Authentication Support**: JWT Bearer token authentication
- **Comprehensive Schemas**: Detailed request/response schemas for all endpoints
- **Role-based Access**: Clear documentation of role requirements for each endpoint

## Available Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/verify-token` - Verify JWT token
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/change-password` - Change user password
- `POST /api/auth/logout` - Logout user
- `POST /api/auth/create-user` - Create user (Admin/HR only)

### System
- `GET /health` - Health check endpoint

## Authentication

Most endpoints require JWT authentication. To use the API:

1. **Login** using `POST /api/auth/login` with email and password
2. **Copy the token** from the response
3. **Click "Authorize"** in Swagger UI
4. **Enter** `Bearer <your-token>` in the authorization field
5. **Test endpoints** that require authentication

## User Roles

The API supports the following user roles:
- **ADMIN**: Full system access
- **MANAGER**: Department and team management
- **HR**: Human resources management
- **EMPLOYEE**: Basic user access

## Response Format

All API responses follow this format:

```json
{
  "success": boolean,
  "message": string,
  "data": object | array,
  "error": string (optional)
}
```

## Error Handling

The API returns appropriate HTTP status codes:
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `429` - Too Many Requests
- `500` - Internal Server Error

## Rate Limiting

The API implements rate limiting:
- **Authentication endpoints**: 5 requests per 15 minutes per IP
- **General endpoints**: 100 requests per 15 minutes per IP

## Development

To add new endpoints to the documentation:

1. Add Swagger JSDoc comments to your route files
2. Define schemas in `src/config/swagger.ts`
3. Use the `@swagger` tag to document endpoints
4. Reference schemas using `$ref: '#/components/schemas/SchemaName'`

Example:
```typescript
/**
 * @swagger
 * /api/example:
 *   get:
 *     summary: Example endpoint
 *     tags: [Example]
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ExampleResponse'
 */
```

## Production

In production, you may want to:
- Disable Swagger UI for security
- Use a different documentation solution
- Implement API versioning
- Add more detailed error responses
