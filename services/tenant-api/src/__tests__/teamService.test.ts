import { describe, it, expect, mock } from 'bun:test';
import { teamService } from '../services/teamService';

describe('teamService', () => {
  it('listMembers returns formatted team member rows with role assignments', async () => {
    const db: any = {
      employee: {
        findMany: mock(async () => [
          {
            id: 'emp-1',
            userId: 'usr-1',
            firstName: 'Sarah',
            lastName: 'Chen',
            email: 'sarah@acme.com',
            avatarUrl: null,
            jobTitle: 'Engineering Manager',
            positionId: 'pos-1',
            position: { id: 'pos-1', name: 'Engineering Lead' },
            status: 'ACTIVE',
          },
        ]),
      },
      roleAssignment: {
        findMany: mock(async () => [
          {
            userId: 'usr-1',
            workspaceId: 'ws1',
            role: { id: 'role-mgr', name: 'People Manager', color: '#3b82f6' },
          },
        ]),
      },
    };

    const members = await teamService.listMembers('ws1', db);
    expect(members).toHaveLength(1);
    expect(members[0].name).toBe('Sarah Chen');
    expect(members[0].position).toBe('Engineering Lead');
    expect(members[0].roleName).toBe('People Manager');
    expect(members[0].status).toBe('active');
  });
});
