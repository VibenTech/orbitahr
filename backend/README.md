# WorkSyncPro Backend API

A comprehensive HRMS (Human Resource Management System) backend built with Node.js, Express, TypeScript, and PostgreSQL.

## Features

- 🔐 **Multi-role Authentication** (Admin, Manager, HR, Employee)
- 👥 **User Management** with role-based access control
- 📊 **Attendance Tracking** with check-in/check-out
- 💰 **Payroll Management** with salary calculations
- 📋 **Project Management** with task assignment
- 💬 **Communication System** with messaging
- 🏢 **Company & Department Management**
- 📈 **Leave Request System**
- 🔒 **Security** with JWT, rate limiting, and validation

## Tech Stack

- **Runtime**: Bun
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT
- **Validation**: express-validator
- **Security**: Helmet, CORS, Rate Limiting

## Project Structure

```
backend/
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/     # Route controllers
│   ├── middleware/      # Custom middleware
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── types/           # TypeScript types
│   ├── utils/           # Utility functions
│   ├── app.ts           # Express app setup
│   └── server.ts        # Server startup
├── prisma/
│   └── schema.prisma    # Database schema
└── package.json
```

## Setup Instructions

### Prerequisites

- [Bun](https://bun.sh/) installed
- PostgreSQL database running
- Node.js (for compatibility)

### 1. Install Dependencies

```bash
bun install
```

### 2. Environment Configuration

Copy the example environment file and configure your settings:

```bash
cp env.example .env
```

Update the `.env` file with your database credentials:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/worksyncpro?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
PORT=3001
NODE_ENV="development"
FRONTEND_URL="http://localhost:3000"
```

### 3. Database Setup

Generate Prisma client:
```bash
bun run db:generate
```

Push database schema:
```bash
bun run db:push
```

Seed the database with initial data:
```bash
bun run db:seed
```

### 4. Start Development Server

```bash
bun run dev
```

The API will be available at `http://localhost:3001`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/verify-token` - Verify JWT token
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/logout` - Logout
- `POST /api/auth/create-user` - Create user (Admin/HR only)

### Health Check
- `GET /health` - API health status

## Demo Accounts

After seeding the database, you can use these demo accounts:

- **Admin**: `admin@worksyncpro.com` / `password`
- **Manager**: `manager@worksyncpro.com` / `password`
- **HR**: `hr@worksyncpro.com` / `password`
- **Employee**: `employee@worksyncpro.com` / `password`

## User Roles & Permissions

### Admin
- Full system access
- Manage all users, companies, departments
- Access all data across the organization
- Manage payroll, attendance, projects

### Manager
- Manage team members in their department
- View team attendance and payroll
- Create and manage projects in their department
- Assign tasks to team members

### HR
- Manage employees and attendance
- Handle payroll processing
- Manage job postings
- View all projects for reporting

### Employee
- View own profile and data
- Manage own attendance
- View assigned tasks and projects
- Submit leave requests

## Database Schema

The system includes the following main entities:

- **Company** - Organization information
- **Department** - Company departments
- **User** - System users with roles
- **Attendance** - Daily attendance records
- **LeaveRequest** - Employee leave requests
- **Payroll** - Monthly payroll records
- **Project** - Project management
- **Task** - Project tasks
- **Message** - Communication system
- **Group** - Group messaging

## Security Features

- JWT-based authentication
- Role-based access control
- Rate limiting on all endpoints
- Input validation and sanitization
- CORS protection
- Helmet security headers
- Password hashing with bcrypt

## Development

### Available Scripts

- `bun run dev` - Start development server with hot reload
- `bun run start` - Start production server
- `bun run build` - Build for production
- `bun run db:generate` - Generate Prisma client
- `bun run db:push` - Push schema to database
- `bun run db:migrate` - Run database migrations
- `bun run db:studio` - Open Prisma Studio
- `bun run db:seed` - Seed database with initial data

### Adding New Features

1. Create database models in `prisma/schema.prisma`
2. Generate Prisma client: `bun run db:generate`
3. Create service in `src/services/`
4. Create controller in `src/controllers/`
5. Create routes in `src/routes/`
6. Add routes to `src/app.ts`
7. Update types in `src/types/`

## Production Deployment

1. Set `NODE_ENV=production` in environment
2. Use a strong `JWT_SECRET`
3. Configure production database
4. Set up proper CORS origins
5. Use a reverse proxy (nginx)
6. Enable HTTPS
7. Set up monitoring and logging

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.