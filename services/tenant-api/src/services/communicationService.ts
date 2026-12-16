import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';
import { pushService } from './pushService';

/** Cast for models/fields added in schema before `prisma generate` refreshes `@prisma/tenant-client`. */
type Db = any;

const notifications = new NotificationService();

export interface SendMessageData {
  senderId: string;
  workspaceId: string;
  content: string;
  receiverId?: string;
  groupId?: string;
}

export interface CreateGroupData {
  workspaceId: string;
  name: string;
  description?: string;
  createdById: string;
  memberIds?: string[];
  departmentId?: string;
  projectId?: string;
  channelType?: string;
}

export class CommunicationService {
  /** Other active members of this workspace — the people the caller can message. */
  async getTeammates(userId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<any[]>> {
    const users = await (db as Db).user.findMany({
      where: {
        id: { not: userId },
        status: 'ACTIVE',
        deletedAt: null,
        memberships: { some: { workspaceId, status: 'ACTIVE', deletedAt: null } },
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
      },
      orderBy: { name: 'asc' },
    });
    return { success: true, message: 'Teammates retrieved', data: users };
  }

  /** Recent DM partners with last message preview and unread counts (for inbox). */
  async listDirectThreads(userId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<any[]>> {
    const recent = await db.message.findMany({
      where: {
        workspaceId,
        groupId: null,
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 800,
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
        receiver: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    const threadByPeer = new Map<
      string,
      (typeof recent)[0] & { peer: { id: string; name: string | null; avatarUrl: string | null } }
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
        workspaceId,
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
  async markDirectThreadRead(userId: string, peerId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<{ updated: number }>> {
    const r = await db.message.updateMany({
      where: {
        workspaceId,
        groupId: null,
        senderId: peerId,
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    });
    return { success: true, message: 'Marked read', data: { updated: r.count } };
  }

  async getGroupForUser(groupId: string, userId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    // Group stores departmentId/projectId as plain columns — there are no Prisma
    // relations to include. Including them (behind an `as any`) made Prisma
    // reject the query, so opening ANY group or channel returned a 500.
    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
      include: {
        group: {
          include: {
            members: {
              include: { user: { select: { id: true, name: true, avatarUrl: true } } },
            },
          },
        },
      },
    });
    if (!membership || membership.group.workspaceId !== workspaceId) {
      return { success: false, message: 'Group not found or access denied' };
    }
    const { group } = membership;
    const [department, project] = await Promise.all([
      group.departmentId
        ? db.department.findFirst({ where: { id: group.departmentId, workspaceId: group.workspaceId }, select: { id: true, name: true } })
        : null,
      group.projectId
        ? db.project.findFirst({ where: { id: group.projectId, workspaceId: group.workspaceId }, select: { id: true, name: true } })
        : null,
    ]);
    return { success: true, message: 'Group', data: { ...group, department, project } };
  }

  async getDirectMessages(
    userId: string,
    peerId: string,
    page: number,
    limit: number,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<PaginatedResponse<any>> {
    const skip = (page - 1) * limit;
    const where = {
      workspaceId,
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
          sender: { select: { id: true, name: true, avatarUrl: true } },
          receiver: { select: { id: true, name: true, avatarUrl: true } },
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
      // Scope the group to the sender's workspace — otherwise a member of one
      // workspace could post into another workspace's channel by id.
      const group = await db.group.findFirst({
        where: { id: data.groupId, workspaceId: data.workspaceId },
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
      // The recipient must be an active member of the sender's workspace — you
      // can only DM people you share a workspace with.
      const receiver = await db.user.findFirst({
        where: {
          id: data.receiverId,
          memberships: { some: { workspaceId: data.workspaceId, status: 'ACTIVE', deletedAt: null } },
        },
        select: { id: true },
      });
      if (!receiver) {
        return { success: false, message: 'Recipient not found' };
      }
    }

    const message = await db.message.create({
      data: {
        workspaceId: data.workspaceId,
        content: data.content,
        senderId: data.senderId,
        receiverId: data.receiverId ?? null,
        groupId: data.groupId ?? null,
      },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
        receiver: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    const senderName =
      message.sender.name?.trim() || 'Someone';
    const preview = data.content.length > 80 ? `${data.content.slice(0, 77)}…` : data.content;
    const FIVE_MIN_AGO = new Date(Date.now() - 5 * 60 * 1000);

    try {
      // ── Direct Message ──────────────────────────────────────────────────────
      if (data.receiverId) {
        // Throttle: skip if we already sent a DM notification from this sender
        // to this receiver in the last 5 minutes (don't spam on fast chats).
        const recentNotif = await (db as Db).notification.findFirst({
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
          await (db as Db).notification.update({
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
            select: { id: true, name: true },
          });
          for (const u of users) {
            const nameLower = ((u as any).name ?? '').toLowerCase().trim();
            const contentLower = data.content.toLowerCase();
            if (nameLower && (
              contentLower.includes(`@${nameLower}`) ||
              contentLower.includes(`@${nameLower.replace(' ', '_')}`) ||
              contentLower.includes(`@${nameLower.split(' ')[0]}`)
            )) {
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
          const recentlySent = await (db as Db).notification.findMany({
            where: {
              userId: { in: nonMentionedOthers.map((m) => m.userId) },
              category: 'communication',
              actionUrl: `/communication/groups/${data.groupId}`,
              createdAt: { gte: FIVE_MIN_AGO },
            },
            select: { id: true, userId: true },
          });
          const alreadyNotifiedMap = new Map(recentlySent.map((n: any) => [n.userId, n.id]));
          const toNotify = nonMentionedOthers.filter((m) => !alreadyNotifiedMap.has(m.userId));
          const toUpdate = recentlySent;

          await Promise.all([
            // Update existing in-app notifications + always push
            ...toUpdate.map((n: any) =>
              (db as Db).notification.update({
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

  async markAsRead(messageId: string, userId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const msg = await db.message.findFirst({ where: { id: messageId, workspaceId } });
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

  async getGroups(userId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<any[]>> {
    const memberships = await db.groupMember.findMany({
      where: { userId, group: { workspaceId } },
      include: {
        group: {
          include: {
            members: {
              include: { user: { select: { id: true, name: true, avatarUrl: true } } },
            },
          },
        },
      },
    });

    const groupIds = memberships.map((m) => m.groupId);
    const [latest, unreads] = groupIds.length
      ? await Promise.all([
          db.message.findMany({
            where: { workspaceId, groupId: { in: groupIds } },
            distinct: ['groupId'],
            orderBy: [{ groupId: 'asc' }, { createdAt: 'desc' }],
            select: { id: true, groupId: true, content: true, createdAt: true, senderId: true, sender: { select: { name: true } } },
          }),
          // Only what was said since they joined: someone new isn't behind on the channel's whole history.
          db.message.groupBy({
            by: ['groupId'],
            where: {
              workspaceId,
              senderId: { not: userId },
              readReceipts: { none: { userId } },
              OR: memberships.map((m) => ({ groupId: m.groupId, createdAt: { gte: m.joinedAt } })),
            },
            _count: { _all: true },
          }),
        ])
      : [[], []];
    const latestByGroup = new Map(latest.map((m) => [m.groupId, m]));
    const unreadByGroup = new Map(unreads.map((u) => [u.groupId, u._count._all]));

    const groups = memberships.map(({ group }) => {
      const last = latestByGroup.get(group.id);
      return {
        ...group,
        lastMessage: last
          ? { id: last.id, content: last.content, createdAt: last.createdAt, senderId: last.senderId, senderName: last.sender.name }
          : null,
        unreadCount: unreadByGroup.get(group.id) ?? 0,
      };
    });
    return { success: true, message: 'Groups retrieved successfully', data: groups };
  }

  async createGroup(data: CreateGroupData, db: PrismaClient): Promise<ApiResponse<any>> {
    // Only users with an active membership in this workspace can be seeded in.
    const requested = [...new Set((data.memberIds ?? []).filter((id) => id !== data.createdById))];
    const allowed = requested.length
      ? (await db.workspaceMembership.findMany({
          where: { workspaceId: data.workspaceId, userId: { in: requested }, status: 'ACTIVE', deletedAt: null },
          select: { userId: true },
        })).map((m) => m.userId)
      : [];
    const group = await db.group.create({
      data: {
        // Group.workspaceId is required — it was never set, so every custom
        // group creation failed with a 500 (hidden behind the `as Db` cast).
        workspaceId: data.workspaceId,
        name: data.name,
        description: data.description,
        channelType: data.channelType ?? 'CUSTOM',
        departmentId: data.departmentId ?? null,
        projectId: data.projectId ?? null,
        members: {
          create: [
            { userId: data.createdById, role: 'admin' },
            ...allowed.map((id) => ({ userId: id, role: 'member' })),
          ],
        },
      } as Db,
      include: {
        members: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
      },
    });

    // Notify all initial members (except creator) that they were added to the new channel
    if (allowed.length > 0) {
      await Promise.all(
        allowed.map((uid) =>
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
    workspaceId: string,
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
    // Membership already implies same-workspace, but filter defensively.
    const where = { groupId, workspaceId };

    const [raw, total] = await Promise.all([
      db.message.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          sender: { select: { id: true, name: true, avatarUrl: true } },
          readReceipts: {
            include: { user: { select: { id: true, name: true } } },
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
    workspaceId: string,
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
        workspaceId,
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

    const group = await db.group.findUniqueOrThrow({ where: { id: groupId }, select: { name: true, workspaceId: true } });
    const colleague = await db.workspaceMembership.findFirst({
      where: { workspaceId: group.workspaceId, userId, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!colleague) {
      return { success: false, message: 'Choose someone from this workspace' };
    }

    const existing = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });
    if (existing) {
      return { success: false, message: 'User is already a member of this group' };
    }

    const member = await db.groupMember.create({
      data: { groupId, userId, role: 'member' },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });

    // Notify the newly added member
    const groupName = group.name;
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

    const { count } = await db.groupMember.deleteMany({ where: { groupId, userId } });
    if (!count) return { success: false, message: 'That person is not in this channel' };

    // Someone must be able to add people: when the last admin goes, the longest-standing member takes over.
    if (!(await db.groupMember.count({ where: { groupId, role: 'admin' } }))) {
      const next = await db.groupMember.findFirst({ where: { groupId }, orderBy: { joinedAt: 'asc' }, select: { userId: true } });
      if (next) await db.groupMember.update({ where: { groupId_userId: { groupId, userId: next.userId } }, data: { role: 'admin' } });
    }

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
    const dept = await (db as Db).department.findUnique({
      where: { id: departmentId },
      include: { employees: { where: { status: 'ACTIVE', deletedAt: null }, select: { userId: true } } },
    });
    if (!dept) return { success: false, message: 'Department not found' };

    const memberIds = new Set<string>((dept.employees ?? []).map((e: any) => e.userId).filter(Boolean));
    if (dept.headEmployeeId) memberIds.add(dept.headEmployeeId);

    // The actor must actually belong to this department — without this check
    // any authenticated user could join (and, if the channel doesn't exist
    // yet, become admin of) an arbitrary department's internal channel.
    if (!memberIds.has(actorId)) {
      return { success: false, message: 'You are not a member of this department' };
    }

    let group: Db = await (db as Db).group.findFirst({
      where: { departmentId, channelType: 'DEPARTMENT' },
      include: { members: true },
    });

    if (!group) {
      group = await (db as Db).group.create({
        data: {
          name: `${dept.name} — channel`,
          description: `Department channel for ${dept.name}`,
          channelType: 'DEPARTMENT',
          departmentId,
          workspaceId: dept.workspaceId,
          members: {
            create: [...memberIds].map((uid: string) => ({
              userId: uid,
              role: uid === actorId ? 'admin' : 'member',
            })),
          },
        },
        include: { members: true },
      });
      return { success: true, message: 'Department channel created', data: group };
    }

    const existingIds = new Set(group.members.map((m: { userId: string }) => m.userId));
    const toAdd = [...memberIds].filter((id) => !existingIds.has(id));
    if (toAdd.length) {
      await (db as Db).groupMember.createMany({
        data: toAdd.map((uid: string) => ({ groupId: group!.id, userId: uid, role: 'member' })),
        skipDuplicates: true,
      });
    }
    const refreshed = await (db as Db).group.findUnique({
      where: { id: group.id },
      include: { members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } } },
    });
    return { success: true, message: 'Department channel ready', data: refreshed };
  }

  async ensureProjectChannel(projectId: string, actorId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    const project = await (db as Db).project.findUnique({
      where: { id: projectId },
      include: { members: { include: { employee: { select: { id: true, userId: true, status: true } } } } },
    });
    if (!project) return { success: false, message: 'Project not found' };

    const memberIds = new Set<string>(
      (project.members ?? [])
        .filter((pu: any) => pu.employee?.status === 'ACTIVE' && pu.employee?.userId)
        .map((pu: any) => pu.employee.userId as string),
    );

    // The actor must actually be a project member — without this check any
    // authenticated user could join (and, if the channel doesn't exist yet,
    // become admin of) an arbitrary project's internal channel.
    if (!memberIds.has(actorId)) {
      return { success: false, message: 'You are not a member of this project' };
    }

    let group: Db = await (db as Db).group.findFirst({
      where: { projectId, channelType: 'PROJECT' },
      include: { members: true },
    });

    if (!group) {
      group = await (db as Db).group.create({
        data: {
          name: `${project.name} — project`,
          description: `Project channel`,
          channelType: 'PROJECT',
          projectId,
          workspaceId: project.workspaceId,
          members: {
            create: [...memberIds].map((uid: string) => ({
              userId: uid,
              role: uid === actorId ? 'admin' : 'member',
            })),
          },
        },
        include: { members: true },
      });
      return { success: true, message: 'Project channel created', data: group };
    }

    const existingIds = new Set(group.members.map((m: { userId: string }) => m.userId));
    const toAdd = [...memberIds].filter((id) => !existingIds.has(id));
    if (toAdd.length) {
      await (db as Db).groupMember.createMany({
        data: toAdd.map((uid: string) => ({ groupId: group!.id, userId: uid, role: 'member' })),
        skipDuplicates: true,
      });
    }
    const refreshed = await (db as Db).group.findUnique({
      where: { id: group.id },
      include: { members: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } } },
    });
    return { success: true, message: 'Project channel ready', data: refreshed };
  }

  async deleteDirectChat(userId: string, peerId: string, workspaceId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    await db.message.deleteMany({
      where: {
        workspaceId,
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
    workspaceId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<any>> {
    // Scoped by workspace: the `communication:edit` branch below bypasses the
    // membership check, so without this an admin in one workspace could edit a
    // channel belonging to another.
    const group = await db.group.findFirst({
      where: { id: groupId, workspaceId },
    });
    if (!group) {
      return { success: false, message: 'Group not found' };
    }

    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    const isAdmin = membership?.role === 'admin' || userPermissions.includes('communication:edit');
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
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
      },
    });

    return { success: true, message: 'Channel updated successfully', data: updated };
  }

  async deleteGroup(
    groupId: string,
    actorId: string,
    userPermissions: string[],
    workspaceId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<null>> {
    // Scoped by workspace — see updateGroup: the `communication:delete` branch
    // bypasses the membership check.
    const group = await db.group.findFirst({
      where: { id: groupId, workspaceId },
    });
    if (!group) {
      return { success: false, message: 'Group not found' };
    }

    const membership = await db.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: actorId } },
    });
    const isAdmin = membership?.role === 'admin' || userPermissions.includes('communication:delete');
    if (!isAdmin) {
      return { success: false, message: 'Only channel admins can delete this channel' };
    }

    await db.group.delete({
      where: { id: groupId },
    });

    return { success: true, message: 'Channel deleted successfully', data: null };
  }
}
