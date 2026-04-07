# Code Style Rules

Applies to: `backend/src/**/*.ts`, `frontend/**/*.ts`, `frontend/**/*.tsx`

## TypeScript
- Strict mode enabled — no implicit `any`
- Define all types/interfaces in `backend/src/types/` (backend) or inline for frontend components
- Use `interface` for object shapes, `type` for unions and aliases
- Prefer `const` over `let`; never `var`

## Backend (Express + Prisma)

### Controllers
```ts
// CORRECT — thin controller
export const getEmployee = async (req: Request, res: Response) => {
  const employee = await employeeService.getById(req.params.id);
  res.json({ success: true, data: employee });
};

// WRONG — logic in controller
export const getEmployee = async (req: Request, res: Response) => {
  const employee = await prisma.user.findUnique({ where: { id: req.params.id } });
  // ...
};
```

### Services
- All Prisma queries live here
- Never import `req` or `res` in services
- Throw errors with descriptive messages — let error middleware handle response

### Response Format
```ts
// Success
res.json({ success: true, data: result, message?: "..." });

// Error
res.status(400).json({ success: false, message: "...", errors?: [...] });
```

### Prisma
- Always use `select` to omit `password` from User queries:
  ```ts
  select: { id: true, email: true, role: true, name: true }
  ```
- Use transactions for multi-step operations: `prisma.$transaction([...])`

## Frontend (Next.js App Router)

- `"use client"` only when needed (event handlers, hooks, browser APIs)
- Server Components by default
- API calls go in custom hooks (`hooks/`) or server actions
- Use shadcn/ui components from `components/ui/` — don't rebuild primitives
- Tailwind for all styling — no inline styles, no CSS modules
