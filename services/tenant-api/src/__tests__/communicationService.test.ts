import { describe, it, expect, mock } from 'bun:test';
import { CommunicationService } from '../services/communicationService';

describe('CommunicationService', () => {
  const service = new CommunicationService();

  describe('sendMessage', () => {
    it('blocks non-admin members from posting in broadcast channel', async () => {
      const db = {
        group: {
          findFirst: mock(async () => ({
            id: "group-123",
            onlyAdminsCanPost: true,
          })),
          findUnique: mock(async () => ({
            id: "group-123",
            onlyAdminsCanPost: true,
          })),
        },
        groupMember: {
          findUnique: mock(async () => ({
            groupId: 'group-123',
            userId: 'user-456',
            role: 'member',
          })),
        },
      } as any;

      const result = await service.sendMessage(
        { senderId: 'user-456', workspaceId: "ws-1", groupId: "group-123", content: 'hello' },
        db,
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('Only admins can send messages to this channel');
    });

    it('allows admin members to post in broadcast channel', async () => {
      const db = {
        group: {
          findFirst: mock(async () => ({
            id: "group-123",
            onlyAdminsCanPost: true,
          })),
          findUnique: mock(async () => ({
            id: "group-123",
            onlyAdminsCanPost: true,
          })),
        },
        groupMember: {
          findUnique: mock(async () => ({
            groupId: 'group-123',
            userId: 'user-789',
            role: 'admin',
          })),
        },
        message: {
          create: mock(async () => ({
            id: 'msg-abc',
            content: 'admin hello',
            senderId: 'user-789',
            groupId: 'group-123',
            sender: { id: 'user-789', firstName: 'Admin', lastName: 'User', avatar: null },
            receiver: null,
          })),
        },
        inAppNotification: {
          findFirst: mock(async () => null),
        },
      } as any;

      const result = await service.sendMessage(
        { senderId: 'user-789', workspaceId: 'ws-1', groupId: 'group-123', content: 'admin hello' },
        db,
      );

      expect(result.success).toBe(true);
      expect(result.data.id).toBe('msg-abc');
    });
  });

  describe('deleteDirectChat', () => {
    it('deletes direct messages between two users', async () => {
      const deleteManyMock = mock(async () => ({ count: 5 }));
      const db = {
        message: {
          deleteMany: deleteManyMock,
        },
      } as any;

      const result = await service.deleteDirectChat("userA", "userB", "ws-1", db);

      expect(result.success).toBe(true);
      expect(deleteManyMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateGroup', () => {
    it('allows admin to edit group settings', async () => {
      const updateMock = mock(async (args: any) => ({
        id: 'group-123',
        ...args.data,
      }));
      const db = {
        group: {
          findFirst: mock(async () => ({ id: "group-123" })),
          findUnique: mock(async () => ({ id: "group-123" })),
          update: updateMock,
        },
        groupMember: {
          findUnique: mock(async () => ({ role: 'admin' })),
        },
      } as any;

      const result = await service.updateGroup(
        'group-123',
        'admin-user',
        { name: 'New Name', onlyAdminsCanPost: true },
        [],
        'ws-1',
        db,
      );

      expect(result.success).toBe(true);
      expect(updateMock).toHaveBeenCalledTimes(1);
    });

    it('blocks non-admin from editing group settings', async () => {
      const db = {
        group: {
          findFirst: mock(async () => ({ id: "group-123" })),
          findUnique: mock(async () => ({ id: "group-123" })),
        },
        groupMember: {
          findUnique: mock(async () => ({ role: 'member' })),
        },
      } as any;

      const result = await service.updateGroup(
        'group-123',
        'regular-user',
        { name: 'New Name' },
        [],
        "ws-1",
        db,
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('Only channel admins can edit channel settings');
    });
  });

  describe('deleteGroup', () => {
    it('allows admin to delete channel', async () => {
      const deleteMock = mock(async () => ({ id: 'group-123' }));
      const db = {
        group: {
          findFirst: mock(async () => ({ id: "group-123" })),
          findUnique: mock(async () => ({ id: "group-123" })),
          delete: deleteMock,
        },
        groupMember: {
          findUnique: mock(async () => ({ role: 'admin' })),
        },
      } as any;

      const result = await service.deleteGroup("group-123", "admin-user", [], "ws-1", db);

      expect(result.success).toBe(true);
      expect(deleteMock).toHaveBeenCalledTimes(1);
    });
  });
});
