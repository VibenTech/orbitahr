// Employee management types and mock data
export interface Employee {
  id: string
  employeeId: string
  firstName: string
  lastName: string
  email: string
  phone: string
  position: string
  department: string
  manager?: string
  hireDate: string
  status: "active" | "inactive" | "terminated"
  salary: number
  avatar?: string
  address: {
    street: string
    city: string
    state: string
    zipCode: string
    country: string
  }
  emergencyContact: {
    name: string
    relationship: string
    phone: string
  }
  documents: Document[]
  skills: string[]
  notes?: string
}

export interface Document {
  id: string
  name: string
  type: "contract" | "id" | "certificate" | "other"
  uploadDate: string
  size: string
  url?: string
}

export interface Department {
  id: string
  name: string
  description: string
  managerId?: string
  employeeCount: number
}

// Mock employee data
export const mockEmployees: Employee[] = [
  {
    id: "1",
    employeeId: "EMP001",
    firstName: "John",
    lastName: "Admin",
    email: "admin@worksyncpro.com",
    phone: "+1 (555) 123-4567",
    position: "System Administrator",
    department: "IT",
    hireDate: "2022-01-15",
    status: "active",
    salary: 85000,
    address: {
      street: "123 Tech Street",
      city: "San Francisco",
      state: "CA",
      zipCode: "94105",
      country: "USA",
    },
    emergencyContact: {
      name: "Jane Admin",
      relationship: "Spouse",
      phone: "+1 (555) 123-4568",
    },
    documents: [
      {
        id: "doc1",
        name: "Employment Contract",
        type: "contract",
        uploadDate: "2022-01-15",
        size: "2.3 MB",
      },
      {
        id: "doc2",
        name: "ID Copy",
        type: "id",
        uploadDate: "2022-01-15",
        size: "1.1 MB",
      },
    ],
    skills: ["System Administration", "Network Security", "Cloud Infrastructure"],
  },
  {
    id: "2",
    employeeId: "EMP002",
    firstName: "Sarah",
    lastName: "Johnson",
    email: "sarah.johnson@worksyncpro.com",
    phone: "+1 (555) 234-5678",
    position: "Senior Developer",
    department: "Engineering",
    manager: "1",
    hireDate: "2022-03-20",
    status: "active",
    salary: 95000,
    address: {
      street: "456 Code Avenue",
      city: "San Francisco",
      state: "CA",
      zipCode: "94107",
      country: "USA",
    },
    emergencyContact: {
      name: "Mike Johnson",
      relationship: "Brother",
      phone: "+1 (555) 234-5679",
    },
    documents: [
      {
        id: "doc3",
        name: "Employment Contract",
        type: "contract",
        uploadDate: "2022-03-20",
        size: "2.1 MB",
      },
    ],
    skills: ["React", "Node.js", "TypeScript", "AWS"],
  },
  {
    id: "3",
    employeeId: "EMP003",
    firstName: "Emily",
    lastName: "Chen",
    email: "hr@worksyncpro.com",
    phone: "+1 (555) 345-6789",
    position: "HR Specialist",
    department: "Human Resources",
    hireDate: "2021-11-10",
    status: "active",
    salary: 70000,
    address: {
      street: "789 People Plaza",
      city: "San Francisco",
      state: "CA",
      zipCode: "94108",
      country: "USA",
    },
    emergencyContact: {
      name: "David Chen",
      relationship: "Husband",
      phone: "+1 (555) 345-6790",
    },
    documents: [
      {
        id: "doc4",
        name: "Employment Contract",
        type: "contract",
        uploadDate: "2021-11-10",
        size: "2.0 MB",
      },
      {
        id: "doc5",
        name: "HR Certification",
        type: "certificate",
        uploadDate: "2021-11-10",
        size: "1.5 MB",
      },
    ],
    skills: ["Recruitment", "Employee Relations", "Performance Management"],
  },
  {
    id: "4",
    employeeId: "EMP004",
    firstName: "Mike",
    lastName: "Rodriguez",
    email: "employee@worksyncpro.com",
    phone: "+1 (555) 456-7890",
    position: "Software Developer",
    department: "Engineering",
    manager: "2",
    hireDate: "2023-02-15",
    status: "active",
    salary: 75000,
    address: {
      street: "321 Developer Drive",
      city: "San Francisco",
      state: "CA",
      zipCode: "94109",
      country: "USA",
    },
    emergencyContact: {
      name: "Maria Rodriguez",
      relationship: "Mother",
      phone: "+1 (555) 456-7891",
    },
    documents: [
      {
        id: "doc6",
        name: "Employment Contract",
        type: "contract",
        uploadDate: "2023-02-15",
        size: "2.2 MB",
      },
    ],
    skills: ["JavaScript", "Python", "React", "Docker"],
  },
  {
    id: "5",
    employeeId: "EMP005",
    firstName: "Lisa",
    lastName: "Wang",
    email: "manager@worksyncpro.com",
    phone: "+1 (555) 567-8901",
    position: "Engineering Manager",
    department: "Engineering",
    hireDate: "2021-08-01",
    status: "active",
    salary: 120000,
    address: {
      street: "654 Manager Lane",
      city: "San Francisco",
      state: "CA",
      zipCode: "94110",
      country: "USA",
    },
    emergencyContact: {
      name: "Tom Wang",
      relationship: "Spouse",
      phone: "+1 (555) 567-8902",
    },
    documents: [
      {
        id: "doc7",
        name: "Employment Contract",
        type: "contract",
        uploadDate: "2021-08-01",
        size: "2.4 MB",
      },
      {
        id: "doc8",
        name: "Management Certification",
        type: "certificate",
        uploadDate: "2021-08-01",
        size: "1.8 MB",
      },
    ],
    skills: ["Team Leadership", "Project Management", "Technical Strategy"],
  },
]

export const mockDepartments: Department[] = [
  {
    id: "1",
    name: "Engineering",
    description: "Software development and technical operations",
    managerId: "5",
    employeeCount: 15,
  },
  {
    id: "2",
    name: "Human Resources",
    description: "Employee relations and organizational development",
    managerId: "3",
    employeeCount: 4,
  },
  {
    id: "3",
    name: "IT",
    description: "Information technology and system administration",
    managerId: "1",
    employeeCount: 6,
  },
  {
    id: "4",
    name: "Sales",
    description: "Business development and customer relations",
    employeeCount: 8,
  },
  {
    id: "5",
    name: "Marketing",
    description: "Brand management and customer acquisition",
    employeeCount: 5,
  },
]

export function getEmployeeById(id: string): Employee | undefined {
  return mockEmployees.find((emp) => emp.id === id)
}

export function getEmployeesByDepartment(department: string): Employee[] {
  return mockEmployees.filter((emp) => emp.department === department)
}

export function getManagerName(managerId?: string): string {
  if (!managerId) return "No Manager"
  const manager = getEmployeeById(managerId)
  return manager ? `${manager.firstName} ${manager.lastName}` : "Unknown Manager"
}
