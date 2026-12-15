import { describe, it, expect, mock } from 'bun:test';
import { oneOnOneService } from '../services/oneOnOneService';

describe('oneOnOneService', () => {
  // Meeting times are read and shown on the workspace clock.
  const workspaceClock = {
    workspace: { findUnique: async () => ({ timezone: 'UTC' }) },
    tenantConfig: { findFirst: async () => null },
  };
  const mockMeeting = {
    id: 'm1',
    workspaceId: 'ws1',
    organizerId: 'emp-mgr',
    attendeeId: 'emp-rep',
    scheduledAt: new Date('2026-08-01T10:00:00Z'),
    durationMinutes: 30,
    location: 'Office Room 1',
    meetingLink: 'https://zoom.us/j/12345678',
    agenda: 'Performance sync',
    notes: 'Private notes for manager & attendee only',
    status: 'SCHEDULED',
    createdAt: new Date(),
    updatedAt: new Date(),
    organizer: { id: 'emp-mgr', firstName: 'Alice', lastName: 'Manager', jobTitle: 'Engineering Director', avatarUrl: null },
    attendee: { id: 'emp-rep', firstName: 'Bob', lastName: 'Developer', jobTitle: 'Software Engineer', avatarUrl: null },
  };

  it('lists meetings and masks private notes for non-party viewers', async () => {
    const db: any = {
      ...workspaceClock,
      oneOnOneMeeting: {
        findMany: mock(async () => [mockMeeting]),
      },
    };

    const asOrganizer = await oneOnOneService.list({}, 'emp-mgr', false, 'ws1', db);
    expect(asOrganizer[0].notes).toBe('Private notes for manager & attendee only');

    const asExternalViewer = await oneOnOneService.list({}, 'emp-other', false, 'ws1', db);
    expect(asExternalViewer[0].notes).toBeNull();
  });

  it('create prevents IDOR by enforcing team scope on attendee', async () => {
    const db: any = {
      ...workspaceClock,
      employee: {
        findFirst: mock(async ({ where }) => {
          if (where.id === 'emp-unrelated') {
            return { id: 'emp-unrelated', managerId: 'emp-other-mgr', departmentId: 'dept-finance' };
          }
          if (where.id === 'emp-mgr') {
            return { id: 'emp-mgr', managerId: null, departmentId: 'dept-eng' };
          }
          return null;
        }),
      },
    };

    await expect(
      oneOnOneService.create(
        { attendeeId: 'emp-unrelated', date: '2026-08-01', time: '10:00' },
        'emp-mgr',
        'team',
        'ws1',
        db,
      ),
    ).rejects.toThrow('You may only schedule 1:1 meetings with your direct reports or manager');
  });

  it('create rejects dangerous javascript: URLs in meetingLink', async () => {
    const db: any = {
      ...workspaceClock,
      employee: {
        findFirst: mock(async () => ({ id: 'emp-rep', managerId: 'emp-mgr', departmentId: 'dept-eng' })),
      },
    };

    await expect(
      oneOnOneService.create(
        { attendeeId: 'emp-rep', date: '2026-08-01', meetingLink: 'javascript:alert(1)' },
        'emp-mgr',
        'team',
        'ws1',
        db,
      ),
    ).rejects.toThrow('Invalid meeting link URL protocol');
  });

  it('create succeeds when attendee is in caller team scope', async () => {
    const db: any = {
      ...workspaceClock,
      employee: {
        findFirst: mock(async ({ where }) => {
          if (where.id === 'emp-rep') {
            return { id: 'emp-rep', managerId: 'emp-mgr', departmentId: 'dept-eng' };
          }
          if (where.id === 'emp-mgr') {
            return { id: 'emp-mgr', managerId: null, departmentId: 'dept-eng' };
          }
          return null;
        }),
      },
      oneOnOneMeeting: {
        create: mock(async () => mockMeeting),
      },
    };

    const created = await oneOnOneService.create(
      { attendeeId: 'emp-rep', date: '2026-08-01', time: '10:00', meetingLink: 'https://meet.google.com/abc-defg-hij' },
      'emp-mgr',
      'team',
      'ws1',
      db,
    );

    expect(created.id).toBe('m1');
    expect(created.attendeeName).toBe('Bob Developer');
  });

  it('update modifies meeting details and clamps duration', async () => {
    const db: any = {
      ...workspaceClock,
      oneOnOneMeeting: {
        findFirst: mock(async () => ({ id: 'm1', organizerId: 'emp-mgr', attendeeId: 'emp-rep', scheduledAt: new Date('2026-01-05T10:00:00Z') })),
        update: mock(async ({ data }) => ({ ...mockMeeting, ...data })),
      },
    };

    const updated = await oneOnOneService.update(
      'm1',
      { durationMinutes: 5000, status: 'COMPLETED' },
      'ws1',
      'emp-mgr',
      false,
      db,
    );

    expect(updated.durationMinutes).toBe(1440);
    expect(updated.status).toBe('COMPLETED');
  });
});
