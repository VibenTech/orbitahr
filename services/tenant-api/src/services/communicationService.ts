import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface SendMessageData {
  senderId: string;
  content: string;
  receiverId?: string;
  groupId?: string;
}

export interface CreateGroupData {
  name: string;
  description?: string;
  createdById: string;
  memberIds?: string[];
}

export class CommunicationService {
  async getDirectMessages(
    userId: string,
    peerId: string,
    page: number,
    limit: number,
    db: PrismaClient,
  ): Promise<PaginatedResponse<any>> {
    const skip = (page - 1) * limit;
    const where = {
      OR: [
        { senderId: userId, receiverId: peerId },
        { senderId: peerId, receiverId: userId },
      ],
      groupId: null,
    };

    const [data, total] = await Promise.all([
      db.message.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        },
      }),
      db.message.count({ where }),
    ]);

    return {
      success: true,
      message: 'Messages retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async sendMessage(data: SendMessageData, db: PrismaClient): Promise<ApiResponse<any>> {
    if (!data.receiverId && !data.groupId) {
      return { success: false, message: 'Either receiverId or groupId is required' };
    }
    if (data.receiverId && data.groupId) {
      return { success: false, message: 'Cannot send to both a user and a group' };
    }

    if (data.groupId) {
      const membership = await db.groupMember.findUnique({
        where: { groupId_userId: { groupId: data.groupId, userId: data.senderId } },
      });
      if (!membership) {
        return { success: false, message: 'You are not a member of this group' };
      }
    }

    if (data.receiverId) {
      const receiver = await db.user.findUnique({ where: { id: data.receiverId }, select: { id: true } });
      if (!receiver) {
        return { success: false, message: 'Recipient not found' };
      }
    }

    const message = await db.message.create({
      data: {
        content: data.content,
        senderId: data.senderId,
        receiverId: data.receiverId ?? null,
        groupId: data.groupId ?? null,
      },
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        receiver: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
    });

    return { success: true, message: 'Message sent', data: message };
  }

  async markAsRead(messageId: string, userId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const msg = await db.message.findUnique({ where: { id: messageId } });
    if (!msg) return { success: false, message: 'Message not found' };
    if (msg.receiverId !== userId) {
      return { success: false, message: 'You cannot mark this message as read' };
    }

    const updated = await db.message.update({
      where: { id: messageId },
      data: { isRead: true },
    });
    return { success: true, message: 'Message marked as read', data: updated };
  }

  async getGroups(userId: string, db: PrismaClient): Promise<ApiResponse<any[]>> {
    const memberships = await db.groupMember.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            members: {
              include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
            },
          },
        },
      },
    });

    const groups = memberships.map((m) => m.group);
    return { success: true, message: 'Groups retrieved successfully', data: groups };
  }

  async createGroup(data: CreateGroupData, db: PrismaClient): Promise<ApiResponse<any>> {
    const group = await db.group.create({
      data: {
        name: data.name,
        description: data.description,
        members: {
          create: [
            { userId: data.createdById, role: 'admin' },
            ...(data.memberIds ?? [])
              .filter((id) => id !== data.createdById)
              .map((id) => ({ userId: id, role: 'member' })),
          ],
        },
      },
      include: {
        members: {
          include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
        },
      },
    });

    return { success: true, message: 'Group created successfully', data: group };
  }

  async getGroupMessages(
    groupId: string,
    userId: string,
    page: number,
    limit: number,
    db: PrismaClient,
  ): Promise<PaginatedResponse<any>> {
    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership) {
      return {
        success: false,
        message: 'You are not a member of this group',
        data: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    const skip = (page - 1) * limit;
    const where = { groupId };

    const [data, total] = await Promise.all([
      db.message.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        },
      }),
      db.message.count({ where }),
    ]);

    return {
      success: true,
      message: 'Group messages retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async addGroupMember(
    groupId: string,
    userId: string,
    requesterId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const requesterMembership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: requesterId } },
    });
    if (!requesterMembership || requesterMembership.role !== 'admin') {
      return { success: false, message: 'Only group admins can add members' };
    }

    const existing = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (existing) {
      return { success: false, message: 'User is already a member of this group' };
    }

    const member = await db.groupMember.create({
      data: { groupId, userId, role: 'member' },
      include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
    });
    return { success: true, message: 'Member added to group', data: member };
  }

  async removeGroupMember(
    groupId: string,
    userId: string,
    requesterId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<void>> {
    const requesterMembership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: requesterId } },
    });
    const isSelf = requesterId === userId;
    if (!isSelf && (!requesterMembership || requesterMembership.role !== 'admin')) {
      return { success: false, message: 'Only group admins can remove members' };
    }

    await db.groupMember.delete({
      where: { groupId_userId: { groupId, userId } },
    });
    return { success: true, message: 'Member removed from group' };
  }
}
