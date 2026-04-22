import type { Request, Response } from 'express';
import { TestService } from '../services/testService';
import { getDb } from '../utils/getDb';
import { getPaginationParams } from '../utils/pagination';
import { sendResponse } from '../utils/response';

export class TestController {
  private testService: TestService;

  constructor() {
    this.testService = new TestService();
  }

  // Admin routes for test management
  public getAllTests = async (req: Request, res: Response) => {
    try {
      const { page, limit, status } = req.query;
      const pagination = getPaginationParams(page as string, limit as string);
      
      const result = await this.testService.getAllTests({
        ...pagination,
        status: status as string,
      }, getDb(req));

      sendResponse(res, 200, 'Tests retrieved successfully', result);
    } catch (error) {
      console.error('Error getting tests:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  public createTest = async (req: Request, res: Response) => {
    try {
      const testData = {
        ...req.body,
        createdById: req.user?.userId,
      };

      const test = await this.testService.createTest(testData, getDb(req));
      sendResponse(res, 201, 'Test created successfully', test);
    } catch (error) {
      console.error('Error creating test:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  public getTestById = async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const userId = req.user!.userId;
      const userRole = req.user!.role;

      const test = await this.testService.getTestById(id, userId, userRole, getDb(req));
      sendResponse(res, 200, 'Test retrieved successfully', test);
    } catch (error) {
      console.error('Error getting test:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public updateTest = async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const updateData = req.body;
      const userId = req.user!.userId;

      const test = await this.testService.updateTest(id, updateData, userId, getDb(req));
      sendResponse(res, 200, 'Test updated successfully', test);
    } catch (error) {
      console.error('Error updating test:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to update this test');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public deleteTest = async (req: Request, res: Response) => {
    try {
      const id = req.params.id as string;
      const userId = req.user!.userId;

      await this.testService.deleteTest(id, userId, getDb(req));
      sendResponse(res, 200, 'Test deleted successfully');
    } catch (error) {
      console.error('Error deleting test:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to delete this test');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  // Question management routes
  public addQuestion = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const questionData = req.body;
      const userId = req.user!.userId;

      const question = await this.testService.addQuestion(testId, questionData, userId, getDb(req));
      sendResponse(res, 201, 'Question added successfully', question);
    } catch (error) {
      console.error('Error adding question:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to add questions to this test');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public updateQuestion = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const questionId = req.params.questionId as string;
      const updateData = req.body;
      const userId = req.user!.userId;

      const question = await this.testService.updateQuestion(testId, questionId, updateData, userId, getDb(req));
      sendResponse(res, 200, 'Question updated successfully', question);
    } catch (error) {
      console.error('Error updating question:', error);
      if (error instanceof Error && error.message === 'Question not found') {
        sendResponse(res, 404, 'Question not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to update this question');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public deleteQuestion = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const questionId = req.params.questionId as string;
      const userId = req.user!.userId;

      await this.testService.deleteQuestion(testId, questionId, userId, getDb(req));
      sendResponse(res, 200, 'Question deleted successfully');
    } catch (error) {
      console.error('Error deleting question:', error);
      if (error instanceof Error && error.message === 'Question not found') {
        sendResponse(res, 404, 'Question not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to delete this question');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  // Test invitation routes
  public inviteUser = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const { userId, message, expiresAt } = req.body;
      const invitedBy = req.user!.userId;

      const invitation = await this.testService.inviteUser(testId, userId, invitedBy!, message, expiresAt);
      sendResponse(res, 201, 'User invited successfully', invitation);
    } catch (error) {
      console.error('Error inviting user:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else if (error instanceof Error && error.message === 'User not found') {
        sendResponse(res, 404, 'User not found');
      } else if (error instanceof Error && error.message === 'User already invited') {
        sendResponse(res, 400, 'User already invited to this test');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public getUserInvitations = async (req: Request, res: Response) => {
    try {
      const userId = req.user!.userId;
      const invitations = await this.testService.getUserInvitations(userId, getDb(req));
      sendResponse(res, 200, 'Invitations retrieved successfully', invitations);
    } catch (error) {
      console.error('Error getting invitations:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  public acceptInvitation = async (req: Request, res: Response) => {
    try {
      const invitationId = req.params.invitationId as string;
      const userId = req.user!.userId;

      await this.testService.acceptInvitation(invitationId, userId, getDb(req));
      sendResponse(res, 200, 'Invitation accepted successfully');
    } catch (error) {
      console.error('Error accepting invitation:', error);
      if (error instanceof Error && error.message === 'Invitation not found') {
        sendResponse(res, 404, 'Invitation not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to accept this invitation');
      } else if (error instanceof Error && error.message === 'Invitation expired') {
        sendResponse(res, 400, 'Invitation has expired');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public declineInvitation = async (req: Request, res: Response) => {
    try {
      const invitationId = req.params.invitationId as string;
      const userId = req.user!.userId;

      await this.testService.declineInvitation(invitationId, userId, getDb(req));
      sendResponse(res, 200, 'Invitation declined successfully');
    } catch (error) {
      console.error('Error declining invitation:', error);
      if (error instanceof Error && error.message === 'Invitation not found') {
        sendResponse(res, 404, 'Invitation not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to decline this invitation');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  // Test taking routes
  public startTest = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const userId = req.user!.userId;

      const attempt = await this.testService.startTest(testId, userId, getDb(req));
      sendResponse(res, 201, 'Test started successfully', attempt);
    } catch (error) {
      console.error('Error starting test:', error);
      if (error instanceof Error && error.message === 'Test not found') {
        sendResponse(res, 404, 'Test not found');
      } else if (error instanceof Error && error.message === 'Not invited to test') {
        sendResponse(res, 403, 'You are not invited to take this test');
      } else if (error instanceof Error && error.message === 'Test already attempted') {
        sendResponse(res, 400, 'You have already attempted this test');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public submitAnswer = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const { questionId, answer, timeSpent } = req.body;
      const userId = req.user!.userId;

      await this.testService.submitAnswer(testId, questionId, answer, timeSpent, userId, getDb(req));
      sendResponse(res, 200, 'Answer submitted successfully');
    } catch (error) {
      console.error('Error submitting answer:', error);
      if (error instanceof Error && error.message === 'Test attempt not found') {
        sendResponse(res, 404, 'Test attempt not found');
      } else if (error instanceof Error && error.message === 'Test not in progress') {
        sendResponse(res, 400, 'Test is not in progress');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public submitTest = async (req: Request, res: Response) => {
    try {
      const testId = req.params.testId as string;
      const userId = req.user!.userId;

      const attempt = await this.testService.submitTest(testId, userId, getDb(req));
      sendResponse(res, 200, 'Test submitted successfully', attempt);
    } catch (error) {
      console.error('Error submitting test:', error);
      if (error instanceof Error && error.message === 'Test attempt not found') {
        sendResponse(res, 404, 'Test attempt not found');
      } else if (error instanceof Error && error.message === 'Test not in progress') {
        sendResponse(res, 400, 'Test is not in progress');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };

  public getUserAttempts = async (req: Request, res: Response) => {
    try {
      const { page, limit } = req.query;
      const pagination = getPaginationParams(page as string, limit as string);
      const userId = req.user!.userId;

      const result = await this.testService.getUserAttempts(userId, pagination, getDb(req));
      sendResponse(res, 200, 'Test attempts retrieved successfully', result);
    } catch (error) {
      console.error('Error getting user attempts:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  public getAttemptDetails = async (req: Request, res: Response) => {
    try {
      const attemptId = req.params.attemptId as string;
      const userId = req.user!.userId;

      const attempt = await this.testService.getAttemptDetails(attemptId, userId, getDb(req));
      sendResponse(res, 200, 'Test attempt retrieved successfully', attempt);
    } catch (error) {
      console.error('Error getting attempt details:', error);
      if (error instanceof Error && error.message === 'Test attempt not found') {
        sendResponse(res, 404, 'Test attempt not found');
      } else if (error instanceof Error && error.message === 'Unauthorized') {
        sendResponse(res, 403, 'Unauthorized to view this attempt');
      } else {
        sendResponse(res, 500, 'Internal server error');
      }
    }
  };
}
