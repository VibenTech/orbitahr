import swaggerJsdoc from 'swagger-jsdoc'
import type { Express } from 'express'
import swaggerUi from 'swagger-ui-express'

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'WorkSyncPro HRMS API',
      version: '1.0.0',
      description: 'A comprehensive Human Resource Management System API',
      contact: {
        name: 'WorkSyncPro Team',
        email: 'support@worksyncpro.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:3001',
        description: 'Development server'
      },
      {
        url: 'https://api.worksyncpro.com',
        description: 'Production server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token'
        }
      },
      schemas: {
        User: {
          type: 'object',
          required: ['id', 'email', 'firstName', 'lastName', 'role', 'companyId', 'hireDate', 'isActive'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique user identifier'
            },
            email: {
              type: 'string',
              format: 'email',
              description: 'User email address'
            },
            firstName: {
              type: 'string',
              description: 'User first name'
            },
            lastName: {
              type: 'string',
              description: 'User last name'
            },
            role: {
              type: 'string',
              enum: ['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE'],
              description: 'User role in the system'
            },
            companyId: {
              type: 'string',
              description: 'Company identifier'
            },
            avatar: {
              type: 'string',
              description: 'User avatar URL'
            },
            departmentId: {
              type: 'string',
              description: 'Department identifier'
            },
            positionId: {
              type: 'string',
              description: 'User job position ID'
            },
            phone: {
              type: 'string',
              description: 'User phone number'
            },
            address: {
              type: 'string',
              description: 'User address'
            },
            dateOfBirth: {
              type: 'string',
              format: 'date',
              description: 'User date of birth'
            },
            hireDate: {
              type: 'string',
              format: 'date',
              description: 'User hire date'
            },
            isActive: {
              type: 'boolean',
              description: 'Whether user is active'
            },
            company: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' }
              }
            },
            department: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' }
              }
            },
            manager: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                firstName: { type: 'string' },
                lastName: { type: 'string' },
                email: { type: 'string' }
              }
            }
          }
        },
        Company: {
          type: 'object',
          required: ['id', 'name', 'isActive'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique company identifier'
            },
            name: {
              type: 'string',
              description: 'Company name'
            },
            description: {
              type: 'string',
              description: 'Company description'
            },
            address: {
              type: 'string',
              description: 'Company address'
            },
            phone: {
              type: 'string',
              description: 'Company phone number'
            },
            email: {
              type: 'string',
              format: 'email',
              description: 'Company email'
            },
            website: {
              type: 'string',
              description: 'Company website'
            },
            isActive: {
              type: 'boolean',
              description: 'Whether company is active'
            }
          }
        },
        Department: {
          type: 'object',
          required: ['id', 'name', 'companyId', 'isActive'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique department identifier'
            },
            name: {
              type: 'string',
              description: 'Department name'
            },
            description: {
              type: 'string',
              description: 'Department description'
            },
            companyId: {
              type: 'string',
              description: 'Company identifier'
            },
            managerId: {
              type: 'string',
              description: 'Department manager identifier'
            },
            isActive: {
              type: 'boolean',
              description: 'Whether department is active'
            }
          }
        },
        Attendance: {
          type: 'object',
          required: ['id', 'userId', 'date', 'checkIn'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique attendance identifier'
            },
            userId: {
              type: 'string',
              description: 'User identifier'
            },
            date: {
              type: 'string',
              format: 'date',
              description: 'Attendance date'
            },
            checkIn: {
              type: 'string',
              format: 'time',
              description: 'Check-in time'
            },
            checkOut: {
              type: 'string',
              format: 'time',
              description: 'Check-out time'
            },
            breakStart: {
              type: 'string',
              format: 'time',
              description: 'Break start time'
            },
            breakEnd: {
              type: 'string',
              format: 'time',
              description: 'Break end time'
            },
            totalHours: {
              type: 'number',
              description: 'Total working hours'
            },
            status: {
              type: 'string',
              enum: ['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY'],
              description: 'Attendance status'
            },
            notes: {
              type: 'string',
              description: 'Attendance notes'
            }
          }
        },
        LeaveRequest: {
          type: 'object',
          required: ['id', 'userId', 'startDate', 'endDate', 'type', 'status'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique leave request identifier'
            },
            userId: {
              type: 'string',
              description: 'User identifier'
            },
            startDate: {
              type: 'string',
              format: 'date',
              description: 'Leave start date'
            },
            endDate: {
              type: 'string',
              format: 'date',
              description: 'Leave end date'
            },
            type: {
              type: 'string',
              enum: ['ANNUAL', 'SICK', 'PERSONAL', 'MATERNITY', 'PATERNITY', 'EMERGENCY'],
              description: 'Type of leave'
            },
            reason: {
              type: 'string',
              description: 'Reason for leave'
            },
            status: {
              type: 'string',
              enum: ['PENDING', 'APPROVED', 'REJECTED'],
              description: 'Leave request status'
            },
            approverId: {
              type: 'string',
              description: 'Approver identifier'
            },
            approvedAt: {
              type: 'string',
              format: 'date-time',
              description: 'Approval timestamp'
            },
            comments: {
              type: 'string',
              description: 'Approver comments'
            }
          }
        },
        Payroll: {
          type: 'object',
          required: ['id', 'userId', 'month', 'year', 'basicSalary'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique payroll identifier'
            },
            userId: {
              type: 'string',
              description: 'User identifier'
            },
            month: {
              type: 'integer',
              minimum: 1,
              maximum: 12,
              description: 'Payroll month'
            },
            year: {
              type: 'integer',
              description: 'Payroll year'
            },
            basicSalary: {
              type: 'number',
              description: 'Basic salary amount'
            },
            allowances: {
              type: 'number',
              description: 'Total allowances'
            },
            deductions: {
              type: 'number',
              description: 'Total deductions'
            },
            overtime: {
              type: 'number',
              description: 'Overtime pay'
            },
            bonus: {
              type: 'number',
              description: 'Bonus amount'
            },
            netSalary: {
              type: 'number',
              description: 'Net salary amount'
            },
            status: {
              type: 'string',
              enum: ['DRAFT', 'PROCESSED', 'PAID'],
              description: 'Payroll status'
            }
          }
        },
        Project: {
          type: 'object',
          required: ['id', 'name', 'companyId', 'status'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique project identifier'
            },
            name: {
              type: 'string',
              description: 'Project name'
            },
            description: {
              type: 'string',
              description: 'Project description'
            },
            companyId: {
              type: 'string',
              description: 'Company identifier'
            },
            departmentId: {
              type: 'string',
              description: 'Department identifier'
            },
            managerId: {
              type: 'string',
              description: 'Project manager identifier'
            },
            startDate: {
              type: 'string',
              format: 'date',
              description: 'Project start date'
            },
            endDate: {
              type: 'string',
              format: 'date',
              description: 'Project end date'
            },
            status: {
              type: 'string',
              enum: ['PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'],
              description: 'Project status'
            },
            priority: {
              type: 'string',
              enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
              description: 'Project priority'
            },
            budget: {
              type: 'number',
              description: 'Project budget'
            }
          }
        },
        Task: {
          type: 'object',
          required: ['id', 'title', 'projectId', 'assigneeId', 'status'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique task identifier'
            },
            title: {
              type: 'string',
              description: 'Task title'
            },
            description: {
              type: 'string',
              description: 'Task description'
            },
            projectId: {
              type: 'string',
              description: 'Project identifier'
            },
            assigneeId: {
              type: 'string',
              description: 'Task assignee identifier'
            },
            status: {
              type: 'string',
              enum: ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED', 'CANCELLED'],
              description: 'Task status'
            },
            priority: {
              type: 'string',
              enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
              description: 'Task priority'
            },
            dueDate: {
              type: 'string',
              format: 'date',
              description: 'Task due date'
            },
            estimatedHours: {
              type: 'number',
              description: 'Estimated hours to complete'
            },
            actualHours: {
              type: 'number',
              description: 'Actual hours spent'
            }
          }
        },
        Message: {
          type: 'object',
          required: ['id', 'senderId', 'content', 'type'],
          properties: {
            id: {
              type: 'string',
              description: 'Unique message identifier'
            },
            senderId: {
              type: 'string',
              description: 'Message sender identifier'
            },
            receiverId: {
              type: 'string',
              description: 'Message receiver identifier (for direct messages)'
            },
            groupId: {
              type: 'string',
              description: 'Group identifier (for group messages)'
            },
            content: {
              type: 'string',
              description: 'Message content'
            },
            type: {
              type: 'string',
              enum: ['DIRECT', 'GROUP'],
              description: 'Message type'
            },
            isRead: {
              type: 'boolean',
              description: 'Whether message is read'
            },
            readAt: {
              type: 'string',
              format: 'date-time',
              description: 'Message read timestamp'
            }
          }
        },
        ApiResponse: {
          type: 'object',
          required: ['success', 'message'],
          properties: {
            success: {
              type: 'boolean',
              description: 'Whether the request was successful'
            },
            message: {
              type: 'string',
              description: 'Response message'
            },
            data: {
              type: 'object',
              description: 'Response data'
            },
            error: {
              type: 'string',
              description: 'Error message if any'
            }
          }
        },
        PaginatedResponse: {
          allOf: [
            { $ref: '#/components/schemas/ApiResponse' },
            {
              type: 'object',
              required: ['pagination'],
              properties: {
                pagination: {
                  type: 'object',
                  required: ['page', 'limit', 'total', 'totalPages'],
                  properties: {
                    page: {
                      type: 'integer',
                      description: 'Current page number'
                    },
                    limit: {
                      type: 'integer',
                      description: 'Items per page'
                    },
                    total: {
                      type: 'integer',
                      description: 'Total number of items'
                    },
                    totalPages: {
                      type: 'integer',
                      description: 'Total number of pages'
                    }
                  }
                }
              }
            }
          ]
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              description: 'User email address'
            },
            password: {
              type: 'string',
              minLength: 6,
              description: 'User password'
            }
          }
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password', 'firstName', 'lastName', 'role', 'companyId'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              description: 'User email address'
            },
            password: {
              type: 'string',
              minLength: 6,
              description: 'User password'
            },
            firstName: {
              type: 'string',
              description: 'User first name'
            },
            lastName: {
              type: 'string',
              description: 'User last name'
            },
            role: {
              type: 'string',
              enum: ['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE'],
              description: 'User role'
            },
            companyId: {
              type: 'string',
              description: 'Company identifier'
            },
            departmentId: {
              type: 'string',
              description: 'Department identifier'
            },
            positionId: {
              type: 'string',
              description: 'User job position ID'
            },
            phone: {
              type: 'string',
              description: 'User phone number'
            }
          }
        },
        AuthResponse: {
          type: 'object',
          required: ['user', 'token'],
          properties: {
            user: {
              $ref: '#/components/schemas/User'
            },
            token: {
              type: 'string',
              description: 'JWT authentication token'
            }
          }
        },
        Error: {
          type: 'object',
          required: ['success', 'message'],
          properties: {
            success: {
              type: 'boolean',
              example: false
            },
            message: {
              type: 'string',
              description: 'Error message'
            },
            error: {
              type: 'string',
              description: 'Detailed error information'
            }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ]
  },
  apis: [
    './src/routes/*.ts',
    './src/controllers/*.ts'
  ]
}

const specs = swaggerJsdoc(options)

export const setupSwagger = (app: Express) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs, {
    explorer: true,
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'WorkSyncPro API Documentation'
  }))
}

export default specs
