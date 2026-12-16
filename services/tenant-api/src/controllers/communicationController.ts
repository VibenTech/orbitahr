import type { Request, Response } from 'express';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';
import { CommunicationService } from '../services/communicationService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const communicationService = new CommunicationService();

/* Field-level read policy — the Communication catalog (rbac.ts) exposes only a
   handful of fields (channel, members, messages, last_message) that map onto the
   thread/group list shapes. The chat payload (sender/receiver/group ids, content,
   timestamps) must never be stripped, so everything structural stays in
   ALWAYS_KEEP; only `members` and `last_message` are field-restrictable. */
const COMMUNICATION_READ_MAP: Record<string, readonly string[]> = {
  members: ['members'],
  last_message: ['lastMessage'],
};
const COMMUNICATION_READ_ALWAYS_KEEP = [
  // message rows
  'id', 'content', 'senderId', 'receiverId', 'groupId', 'sender', 'receiver',
  'isRead', 'readReceipts', 'createdAt', 'updatedAt',
  // direct-thread rows
  'peerId', 'peer', 'unreadCount',
  // group rows
  'name', 'description', 'channelType', 'departmentId', 'projectId',
  'onlyAdminsCanPost', 'createdById',
] as const;

/** Resolve the communication read rule for the current request. */
function commRule(req: Request) {
  return expandFieldRule(getFieldRule(req, 'communication', 'view'), COMMUNICATION_READ_MAP);
}

export class CommunicationController {
  async getTeammates(req: Request, res: Response) {
    try {
      const result = await communicationService.getTeammates(req.user!.userId, req.user!.workspaceId!, getDb(req));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getTeammates:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async listDirectThreads(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const result = await communicationService.listDirectThreads(userId, req.user!.workspaceId!, getDb(req));
      return res.status(200).json(successResponse(filterFields(result.data as object[], commRule(req), COMMUNICATION_READ_ALWAYS_KEEP), result.message));
    } catch (error) {
      console.error('Error in listDirectThreads:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async markDirectThreadRead(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const peerId = req.body['peerId'] as string;
      const result = await communicationService.markDirectThreadRead(userId, peerId, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(400).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in markDirectThreadRead:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getGroup(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const result = await communicationService.getGroupForUser(groupId, userId, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(404).json(errorResponse(result.message));
      return res.status(200).json(successResponse(filterFields(result.data as object, commRule(req), COMMUNICATION_READ_ALWAYS_KEEP), result.message));
    } catch (error) {
      console.error('Error in getGroup:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getDirectMessages(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const peerId = req.params['peerId'] as string;
      const parsedPage = parseInt(String(req.query['page'] ?? '1'), 10);
      const parsedLimit = parseInt(String(req.query['limit'] ?? '20'), 10);
      const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
      const limit = Number.isFinite(parsedLimit)
        ? Math.min(200, Math.max(1, parsedLimit))
        : 50;

      const result = await communicationService.getDirectMessages(userId, peerId, page, limit, req.user!.workspaceId!, getDb(req));
      return res.status(200).json(successResponse(filterFields(result.data as object[], commRule(req), COMMUNICATION_READ_ALWAYS_KEEP), result.message, result.pagination));
    } catch (error) {
      console.error('Error in getDirectMessages:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async sendMessage(req: Request, res: Response) {
    try {
      const senderId = req.user!.userId;
      const { content, receiverId, groupId } = req.body;

      const result = await communicationService.sendMessage(
        { senderId, workspaceId: req.user!.workspaceId!, content, receiverId, groupId },
        getDb(req),
      );

      if (!result.success) return res.status(400).json(errorResponse(result.message));
      return res.status(201).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in sendMessage:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async markAsRead(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const messageId = req.params['messageId'] as string;

      const result = await communicationService.markAsRead(messageId, userId, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(400).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in markAsRead:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getGroups(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const result = await communicationService.getGroups(userId, req.user!.workspaceId!, getDb(req));
      return res.status(200).json(successResponse(filterFields(result.data as object[], commRule(req), COMMUNICATION_READ_ALWAYS_KEEP), result.message));
    } catch (error) {
      console.error('Error in getGroups:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async createGroup(req: Request, res: Response) {
    try {
      const createdById = req.user!.userId;
      // Department and project channels come only from their own routes, which check membership.
      const { name, description, memberIds } = req.body;

      const result = await communicationService.createGroup(
        { name, description, createdById, memberIds, workspaceId: req.user!.workspaceId! },
        getDb(req),
      );

      if (!result.success) return res.status(400).json(errorResponse(result.message));
      return res.status(201).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in createGroup:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getGroupMessages(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const parsedPage = parseInt(String(req.query['page'] ?? '1'), 10);
      const parsedLimit = parseInt(String(req.query['limit'] ?? '20'), 10);
      const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
      const limit = Number.isFinite(parsedLimit)
        ? Math.min(200, Math.max(1, parsedLimit))
        : 50;

      const result = await communicationService.getGroupMessages(groupId, userId, page, limit, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(200).json(successResponse(filterFields(result.data as object[], commRule(req), COMMUNICATION_READ_ALWAYS_KEEP), result.message, result.pagination));
    } catch (error) {
      console.error('Error in getGroupMessages:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async markGroupChannelRead(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const result = await communicationService.markGroupChannelRead(groupId, userId, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in markGroupChannelRead:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async addGroupMember(req: Request, res: Response) {
    try {
      const requesterId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const { userId } = req.body;

      const result = await communicationService.addGroupMember(groupId, userId, requesterId, getDb(req));
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(201).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in addGroupMember:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async removeGroupMember(req: Request, res: Response) {
    try {
      const requesterId = req.user!.userId;
      const { groupId, userId } = req.params as { groupId: string; userId: string };

      const result = await communicationService.removeGroupMember(groupId, userId, requesterId, getDb(req));
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(200).json(successResponse(null, result.message));
    } catch (error) {
      console.error('Error in removeGroupMember:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async ensureDepartmentChannel(req: Request, res: Response) {
    try {
      const departmentId = req.params['departmentId'] as string;
      const actorId = req.user!.userId;
      const result = await communicationService.ensureDepartmentChannel(departmentId, actorId, getDb(req));
      if (!result.success) return res.status(400).json(errorResponse(result.message));
      const created =
        typeof result.message === 'string' && result.message.endsWith(' created');
      return res.status(created ? 201 : 200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('ensureDepartmentChannel:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async ensureProjectChannel(req: Request, res: Response) {
    try {
      const projectId = req.params['projectId'] as string;
      const actorId = req.user!.userId;
      const result = await communicationService.ensureProjectChannel(projectId, actorId, getDb(req));
      if (!result.success) return res.status(400).json(errorResponse(result.message));
      const created =
        typeof result.message === 'string' && result.message.endsWith(' created');
      return res.status(created ? 201 : 200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('ensureProjectChannel:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async deleteDirectChat(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const peerId = req.params['peerId'] as string;
      const result = await communicationService.deleteDirectChat(userId, peerId, req.user!.workspaceId!, getDb(req));
      if (!result.success) return res.status(400).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in deleteDirectChat:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async updateGroup(req: Request, res: Response) {
    try {
      const actorId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const { name, description, onlyAdminsCanPost } = req.body;
      const userPermissions = req.userPermissions || [];
      const result = await communicationService.updateGroup(
        groupId,
        actorId,
        { name, description, onlyAdminsCanPost },
        userPermissions,
        req.user!.workspaceId!,
        getDb(req),
      );
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in updateGroup:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async deleteGroup(req: Request, res: Response) {
    try {
      const actorId = req.user!.userId;
      const groupId = req.params['groupId'] as string;
      const userPermissions = req.userPermissions || [];
      const result = await communicationService.deleteGroup(
        groupId,
        actorId,
        userPermissions,
        req.user!.workspaceId!,
        getDb(req),
      );
      if (!result.success) return res.status(403).json(errorResponse(result.message));
      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in deleteGroup:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
