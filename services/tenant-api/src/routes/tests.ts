import { Router } from 'express';
import { TestController } from '../controllers/testController';
import { 
  authenticateToken, 
  requireAdmin, 
  requireAnyRole 
} from '../middleware/auth';
import { 
  validateCreateTest, 
  validateCreateQuestion,
  validateTestInvitation
} from '../middleware/validation';



const router = Router();
const testController = new TestController();

// Admin routes for test management


router.get('/', authenticateToken, requireAdmin, testController.getAllTests);


router.post('/', authenticateToken, requireAdmin, validateCreateTest, testController.createTest);

// Static one-segment paths before GET /:id (otherwise "invitations" / "attempts" are treated as test ids)


router.get('/invitations', authenticateToken, testController.getUserInvitations);


router.get('/attempts', authenticateToken, testController.getUserAttempts);


router.get('/attempts/:attemptId', authenticateToken, testController.getAttemptDetails);


router.get('/:id', authenticateToken, testController.getTestById);


router.put('/:id', authenticateToken, requireAdmin, testController.updateTest);


router.delete('/:id', authenticateToken, requireAdmin, testController.deleteTest);

// Question management routes


router.post('/:testId/questions', authenticateToken, requireAdmin, validateCreateQuestion, testController.addQuestion);


router.put('/:testId/questions/:questionId', authenticateToken, requireAdmin, testController.updateQuestion);


router.delete('/:testId/questions/:questionId', authenticateToken, requireAdmin, testController.deleteQuestion);

// Test invitation routes


router.post('/:testId/invite', authenticateToken, requireAdmin, validateTestInvitation, testController.inviteUser);


router.post('/invitations/:invitationId/accept', authenticateToken, testController.acceptInvitation);


router.post('/invitations/:invitationId/decline', authenticateToken, testController.declineInvitation);

// Test taking routes


router.post('/:testId/start', authenticateToken, testController.startTest);


router.post('/:testId/submit-answer', authenticateToken, testController.submitAnswer);


router.post('/:testId/submit', authenticateToken, testController.submitTest);

export default router;
