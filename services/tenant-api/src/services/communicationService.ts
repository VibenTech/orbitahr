import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';
import { pushService } from './pushService';

/** Cast for models/fields added in schema before `prisma generate` refreshes `@prisma/tenant-client`. */
type Db = any;

const notifications = new NotificationService();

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
  departmentId?: string;
  projectId?: string;
  channelType?: string;
}

export class CommunicationService {
  async getTeammates(db: PrismaClient): Promise<ApiResponse<any[]>> {
    const users = await db.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        avatar: true,
        avatarUrl: true,
        roleRef: { select: { name: true } },
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
    });
    const formatted = users.map((u: any) => ({
      ...u,
      role: u.roleRef?.name || '',
    }));
    return { success: true, message: 'Teammates retrieved', data: formatted };
  }

  /** Recent DM partners with last message preview and unread counts (for inbox). */
  async listDirectThreads(userId: string, db: PrismaClient): Promise<ApiResponse<any[]>> {
    const recent = await db.message.findMany({
      where: {
        groupId: null,
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 800,
      include: {
        sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        receiver: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
    });

    const threadByPeer = new Map<
      string,
      (typeof recent)[0] & { peer: { id: string; firstName: string; lastName: string; avatar: string | null } }
    >();
    for (const m of recent) {
      const peerId = m.senderId === userId ? m.receiverId! : m.senderId;
      if (threadByPeer.has(peerId)) continue;
      const peer = m.senderId === peerId ? m.sender : m.receiver!;
      threadByPeer.set(peerId, { ...m, peer });
    }

    const unreads = await db.message.groupBy({
      by: ['senderId'],
      where: {
        receiverId: userId,
        isRead: false,
        groupId: null,
      },
      _count: { _all: true },
    });
    const unreadMap = new Map(unreads.map((u) => [u.senderId, u._count._all]));

    const data = [...threadByPeer.values()]
      .map((row) => ({
        peerId: row.peer.id,
        peer: row.peer,
        lastMessage: {
          id: row.id,
          content: row.content,
          createdAt: row.createdAt,
          senderId: row.senderId,
        },
        unreadCount: unreadMap.get(row.peer.id) ?? 0,
      }))
      .sort((a, b) => new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime());

    return { success: true, message: 'Threads', data };
  }

  /** Mark all DMs from a peer to the current user as read. */
  async markDirectThreadRead(userId: string, peerId: string, db: PrismaClient): Promise<ApiResponse<{ updated: number }>> {
    const r = await db.message.updateMany({
      where: {
        groupId: null,
        senderId: peerId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });
    return { success: true, message: 'Marked read', data: { updated: r.count } };
  }

  async getGroupForUser(groupId: string, userId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
      include: {
        group: {
          include: {
            members: {
              include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
            },
            department: { select: { id: true, name: true } },
            project: { select: { id: true, name: true } },
          },
        },
      } as any,
    });
    if (!membership) return { success: false, message: 'Group not found or access denied' };
    return { success: true, message: 'Group', data: (membership as unknown as { group: unknown }).group };
  }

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

    const [raw, total] = await Promise.all([
      db.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
          receiver: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        },
      }),
      db.message.count({ where }),
    ]);
    const data = [...raw].reverse();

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
      const group = await db.group.findUnique({
        where: { id: data.groupId },
        select: { onlyAdminsCanPost: true },
      });
      if (!group) {
        return { success: false, message: 'Group not found' };
      }
      const membership = await db.groupMember.findUnique({
        where: { groupId_userId: { groupId: data.groupId, userId: data.senderId } },
      });
      if (!membership) {
        return { success: false, message: 'You are not a member of this group' };
      }
      if ((group as any).onlyAdminsCanPost && membership.role !== 'admin') {
        return { success: false, message: 'Only admins can send messages to this channel.' };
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

    const senderName =
      `${message.sender.firstName} ${message.sender.lastName}`.trim() || 'Someone';
    const preview = data.content.length > 80 ? `${data.content.slice(0, 77)}…` : data.content;
    const FIVE_MIN_AGO = new Date(Date.now() - 5 * 60 * 1000);

    try {
      // ── Direct Message ──────────────────────────────────────────────────────
      if (data.receiverId) {
        // Throttle: skip if we already sent a DM notification from this sender
        // to this receiver in the last 5 minutes (don't spam on fast chats).
        const recentNotif = await db.inAppNotification.findFirst({
          where: {
            userId: data.receiverId,
            category: 'communication',
            actionUrl: `/communication/direct/${data.senderId}`,
            createdAt: { gte: FIVE_MIN_AGO },
          },
          select: { id: true },
        });

        if (recentNotif) {
          // Update the existing in-app notification with the latest message content
          // and reset to unread. Push is always sent regardless of the throttle.
          await db.inAppNotification.update({
            where: { id: recentNotif.id },
            data: { message: preview, isRead: false },
          });
          pushService.sendToUser(
            data.receiverId,
            { title: `💬 ${senderName}`, body: preview, url: `/communication/direct/${data.senderId}` },
            db,
          ).catch(() => null);
        } else {
          await notifications.create(
            data.receiverId,
            `💬 ${senderName}`,
            preview,
            db,
            {
              type: 'info',
              category: 'communication',
              actionUrl: `/communication/direct/${data.senderId}`,
            },
          );
        }

        // ── @mention in DM (always notify, no throttle) ──────────────────────
        // (mentions in a DM are already covered by the DM notification above)

      // ── Group / Channel Message ─────────────────────────────────────────────
      } else if (data.groupId) {
        // Resolve group name for the notification title
        const group = await db.group.findUnique({
          where: { id: data.groupId },
          select: { name: true, members: { select: { userId: true } } },
        });
        const groupName = (group as any)?.name ?? 'a channel';
        const members: Array<{ userId: string }> = (group as any)?.members ?? [];
        const others = members.filter((m) => m.userId !== data.senderId);

        // Detect @mentions in the message content
        // Pattern: @FirstName or @FirstName LastName (case-insensitive)
        const mentionedUserIds = new Set<string>();
        if (data.content.includes('@')) {
          const users = await db.user.findMany({
            where: { id: { in: others.map((m) => m.userId) } },
            select: { id: true, firstName: true, lastName: true },
          });
          for (const u of users) {
            const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
            const firstName = u.firstName.toLowerCase();
            const contentLower = data.content.toLowerCase();
            if (
              contentLower.includes(`@${firstName}`) ||
              contentLower.includes(`@${fullName.replace(' ', '_')}`) ||
              contentLower.includes(`@${fullName}`)
            ) {
              mentionedUserIds.add(u.id);
            }
          }
        }

        // Send mention notifications immediately (high priority — always shown)
        await Promise.all(
          [...mentionedUserIds].map((uid) =>
            notifications.create(
              uid,
              `🔔 ${senderName} mentioned you in #${groupName}`,
              preview,
              db,
              {
                type: 'warning',
                category: 'communication',
                actionUrl: `/communication/groups/${data.groupId}`,
              },
            ).catch(() => null),
          ),
        );

        // For non-mentioned members: throttle per-group (max 1 notification per 5 min)
        const nonMentionedOthers = others.filter((m) => !mentionedUserIds.has(m.userId));
        if (nonMentionedOthers.length > 0) {
          // Check which members already got a group notification in last 5 min
          const recentlySent = await db.inAppNotification.findMany({
            where: {
              userId: { in: nonMentionedOthers.map((m) => m.userId) },
              category: 'communication',
              actionUrl: `/communication/groups/${data.groupId}`,
              createdAt: { gte: FIVE_MIN_AGO },
            },
            select: { id: true, userId: true },
          });
          const alreadyNotifiedMap = new Map(recentlySent.map((n) => [n.userId, n.id]));
          const toNotify = nonMentionedOthers.filter((m) => !alreadyNotifiedMap.has(m.userId));
          const toUpdate = recentlySent;

          await Promise.all([
            // Update existing in-app notifications + always push
            ...toUpdate.map((n) =>
              db.inAppNotification.update({
                where: { id: n.id },
                data: { message: `${senderName}: ${preview}`, isRead: false },
              })
              .then(() =>
                pushService.sendToUser(
                  n.userId,
                  { title: `#${groupName}`, body: `${senderName}: ${preview}`, url: `/communication/groups/${data.groupId}` },
                  db,
                ),
              )
              .catch(() => null),
            ),
            // Create notifications for members who haven't gotten one yet
            ...toNotify.map((m) =>
              notifications.create(
                m.userId,
                `#${groupName}`,
                `${senderName}: ${preview}`,
                db,
                {
                  type: 'info',
                  category: 'communication',
                  actionUrl: `/communication/groups/${data.groupId}`,
                },
              ).catch(() => null),
            ),
          ]);
        }
      }
    } catch (e) {
      console.warn('[communication] notification failed:', e);
    }

    return { success: true, message: 'Message sent', data: message };
  }

  async markAsRead(messageId: string, userId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const msg = await db.message.findUnique({ where: { id: messageId } });
    if (!msg) return { success: false, message: 'Message not found' };

    if (msg.groupId) {
      const membership = await db.groupMember.findUnique({
        where: { groupId_userId: { groupId: msg.groupId, userId } },
      });
      if (!membership) return { success: false, message: 'You are not a member of this channel' };
      await (db as Db).messageRead.upsert({
        where: { messageId_userId: { messageId, userId } },
        create: { messageId, userId },
        update: { readAt: new Date() },
      });
      return { success: true, message: 'Read receipt recorded', data: { messageId, userId } };
    }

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

    // Per-channel unread count + last message so the sidebar can render badges
    // and previews without N extra requests.
    const groupIds = groups.map((g) => g.id);
    const [unreadRows, lastMessages] = await Promise.all([
      groupIds.length
        ? db.message.groupBy({
            by: ['groupId'],
            where: {
              groupId: { in: groupIds },
              senderId: { not: userId },
              NOT: { readReceipts: { some: { userId } } },
            } as Db,
            _count: { _all: true },
          } as Db)
        : Promise.resolve([] as any[]),
      Promise.all(
        groupIds.map((groupId) =>
          db.message.findFirst({
            where: { groupId },
            orderBy: { createdAt: 'desc' },
            select: {
              groupId: true,
              content: true,
              createdAt: true,
              senderId: true,
              sender: { select: { id: true, firstName: true, lastName: true } },
            },
          }),
        ),
      ),
    ]);

    const unreadByGroup = new Map<string, number>(
      (unreadRows as any[]).map((r) => [r.groupId as string, r._count._all as number]),
    );
    const lastByGroup = new Map<string, any>(
      (lastMessages as any[]).filter(Boolean).map((m) => [m.groupId as string, m]),
    );

    const data = groups.map((g) => ({
      ...g,
      unreadCount: unreadByGroup.get(g.id) ?? 0,
      lastMessage: lastByGroup.get(g.id) ?? null,
    }));

    return { success: true, message: 'Groups retrieved successfully', data };
  }

  async createGroup(data: CreateGroupData, db: PrismaClient): Promise<ApiResponse<any>> {
    const group = await db.group.create({
      data: {
        name: data.name,
        description: data.description,
        channelType: data.channelType ?? 'CUSTOM',
        departmentId: data.departmentId ?? null,
        projectId: data.projectId ?? null,
        members: {
          create: [
            { userId: data.createdById, role: 'admin' },
            ...(data.memberIds ?? [])
              .filter((id) => id !== data.createdById)
              .map((id) => ({ userId: id, role: 'member' })),
          ],
        },
      } as Db,
      include: {
        members: {
          include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
        },
      },
    });

    // Notify all initial members (except creator) that they were added to the new channel
    const otherMembers = (data.memberIds ?? []).filter((id) => id !== data.createdById);
    if (otherMembers.length > 0) {
      await Promise.all(
        otherMembers.map((uid) =>
          notifications.create(
            uid,
            `Added to #${data.name}`,
            'You have been added to a new channel. Click to open it.',
            db,
            { type: 'info', category: 'communication', actionUrl: `/communication/groups/${group.id}` },
          ).catch(() => null),
        ),
      );
    }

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

    const [raw, total] = await Promise.all([
      db.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
          readReceipts: {
            include: { user: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      } as Db),
      db.message.count({ where }),
    ]);
    const data = [...raw].reverse();
    return {
      success: true,
      message: 'Group messages retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Record MessageRead for all peer messages in the channel the viewer has not yet acknowledged. */
  async markGroupChannelRead(
    groupId: string,
    userId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<{ created: number }>> {
    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (!membership) {
      return { success: false, message: 'You are not a member of this channel' };
    }

    const pending = await db.message.findMany({
      where: {
        groupId,
        senderId: { not: userId },
        NOT: {
          readReceipts: { some: { userId } },
        },
      } as any,
      select: { id: true },
    });

    if (!pending.length) {
      return { success: true, message: 'Channel already read', data: { created: 0 } };
    }

    await (db as Db).messageRead.createMany({
      data: pending.map((m) => ({ messageId: m.id, userId })),
      skipDuplicates: true,
    });

    return { success: true, message: 'Channel marked read', data: { created: pending.length } };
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

    // Notify the newly added member
    const group = await db.group.findUnique({
      where: { id: groupId },
      select: { name: true },
    });
    const groupName = group?.name ?? 'a channel';
    notifications.create(
      userId,
      `Added to #${groupName}`,
      'You have been added to a new channel. Click to open it.',
      db,
      { type: 'info', category: 'communication', actionUrl: `/communication/groups/${groupId}` },
    ).catch(() => null);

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

    // Capture group name before deleting the membership
    const groupRow = await db.group.findUnique({
      where: { id: groupId },
      select: { name: true },
    });
    const groupName = groupRow?.name ?? 'a channel';

    await db.groupMember.delete({
      where: { groupId_userId: { groupId, userId } },
    });

    // Notify the removed member (not self-leave)
    if (!isSelf) {
      notifications.create(
        userId,
        `Removed from #${groupName}`,
        'You have been removed from a channel.',
        db,
        { type: 'warning', category: 'communication' },
      ).catch(() => null);
    }

    return { success: true, message: 'Member removed from group' };
  }

  /** Ensures a single department channel exists and syncs active department members. */
  async ensureDepartmentChannel(departmentId: string, actorId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const dept = await db.department.findUnique({
      where: { id: departmentId },
      include: { users: { where: { isActive: true }, select: { id: true } } },
    });
    if (!dept) return { success: false, message: 'Department not found' };

    let group: Db = await db.group.findFirst({
      where: { departmentId, channelType: 'DEPARTMENT' } as Db,
      include: { members: true },
    });

    const memberIds = new Set(dept.users.map((u) => u.id));
    if (dept.managerId) memberIds.add(dept.managerId);
    memberIds.add(actorId);

    if (!group) {
      group = await db.group.create({
        data: {
          name: `${dept.name} — channel`,
          description: `Department channel for ${dept.name}`,
          channelType: 'DEPARTMENT',
          departmentId,
          members: {
            create: [...memberIds].map((uid) => ({
              userId: uid,
              role: uid === actorId ? 'admin' : 'member',
            })),
          },
        } as Db,
        include: { members: true },
      });
      return { success: true, message: 'Department channel created', data: group };
    }

    const existingIds = new Set(group.members.map((m: { userId: string }) => m.userId));
    const toAdd = [...memberIds].filter((id) => !existingIds.has(id));
    if (toAdd.length) {
      await db.groupMember.createMany({
        data: toAdd.map((uid) => ({ groupId: group!.id, userId: uid, role: 'member' })),
        skipDuplicates: true,
      });
    }
    const refreshed = await db.group.findUnique({
      where: { id: group.id },
      include: { members: { include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } } } },
    });
    return { success: true, message: 'Department channel ready', data: refreshed };
  }

  async ensureProjectChannel(projectId: string, actorId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: { users: { include: { user: { select: { id: true, isActive: true } } } } },
    });
    if (!project) return { success: false, message: 'Project not found' };

    let group: Db = await db.group.findFirst({
      where: { projectId, channelType: 'PROJECT' } as Db,
      include: { members: true },
    });

    const memberIds = new Set(
      project.users.filter((pu) => pu.user.isActive).map((pu) => pu.userId),
    );
    memberIds.add(project.createdById);
    memberIds.add(actorId);

    if (!group) {
      group = await db.group.create({
        data: {
          name: `${project.name} — project`,
          description: `Project channel`,
          channelType: 'PROJECT',
          projectId,
          members: {
            create: [...memberIds].map((uid) => ({
              userId: uid,
              role: uid === actorId ? 'admin' : 'member',
            })),
          },
        } as Db,
        include: { members: true },
      });
      return { success: true, message: 'Project channel created', data: group };
    }

    const existingIds = new Set(group.members.map((m: { userId: string }) => m.userId));
    const toAdd = [...memberIds].filter((id) => !existingIds.has(id));
    if (toAdd.length) {
      await db.groupMember.createMany({
        data: toAdd.map((uid) => ({ groupId: group!.id, userId: uid, role: 'member' })),
        skipDuplicates: true,
      });
    }
    const refreshed = await db.group.findUnique({
      where: { id: group.id },
      include: { members: { include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } } } },
    });
    return { success: true, message: 'Project channel ready', data: refreshed };
  }

  async deleteDirectChat(userId: string, peerId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    await db.message.deleteMany({
      where: {
        groupId: null,
        OR: [
          { senderId: userId, receiverId: peerId },
          { senderId: peerId, receiverId: userId },
        ],
      },
    });
    return { success: true, message: 'Direct chat deleted successfully', data: null };
  }

  async updateGroup(
    groupId: string,
    actorId: string,
    data: { name?: string; description?: string; onlyAdminsCanPost?: boolean },
    userPermissions: string[],
    db: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const group = await db.group.findUnique({
      where: { id: groupId },
    });
    if (!group) {
      return { success: false, message: 'Group not found' };
    }

    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    const isAdmin = membership?.role === 'admin' || userPermissions.includes('communication:channel:edit');
    if (!isAdmin) {
      return { success: false, message: 'Only channel admins can edit channel settings' };
    }

    const updated = await db.group.update({
      where: { id: groupId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.onlyAdminsCanPost !== undefined && { onlyAdminsCanPost: data.onlyAdminsCanPost }),
      },
      include: {
        members: {
          include: { user: { select: { id: true, firstName: true, lastName: true, avatar: true } } },
        },
      },
    });

    return { success: true, message: 'Channel updated successfully', data: updated };
  }

  async deleteGroup(groupId: string, actorId: string, userPermissions: string[], db: PrismaClient): Promise<ApiResponse<null>> {
    const group = await db.group.findUnique({
      where: { id: groupId },
    });
    if (!group) {
      return { success: false, message: 'Group not found' };
    }

    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    const isAdmin = membership?.role === 'admin' || userPermissions.includes('communication:channel:delete');
    if (!isAdmin) {
      return { success: false, message: 'Only channel admins can delete this channel' };
    }

    await db.group.delete({
      where: { id: groupId },
    });

    return { success: true, message: 'Channel deleted successfully', data: null };
  }
}
