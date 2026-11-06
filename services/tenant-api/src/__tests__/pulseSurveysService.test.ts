import { describe, it, expect, mock } from 'bun:test';
import { pulseSurveysService } from '../services/pulseSurveysService';
import { pulseSurveyResponsesService } from '../services/pulseSurveyResponsesService';

describe('pulseSurveysService', () => {
  it('list returns mapped surveys', async () => {
    const db: any = {
      teamPulseSurvey: {
        findMany: mock(async () => [
          {
            id: 's1',
            name: 'Q1 Survey',
            audience: 'all',
            createdAt: new Date('2026-01-01'),
            deadline: new Date('2026-01-15'),
            isAnonymous: true,
            status: 'ACTIVE',
            workspaceId: 'w1',
            responses: [],
          },
        ]),
      },
    };

    const res = await pulseSurveysService.list('ws1', db);
    expect(res.length).toBe(1);
    expect(res[0].id).toBe('s1');
    expect(res[0].title).toBe('Q1 Survey');
    expect(res[0].startsAt).toBeDefined();
    expect(res[0].endsAt).toBeDefined();
  });

  it('getSummary aggregates statistics correctly', async () => {
    const db: any = {
      teamPulseSurvey: {
        findMany: mock(async () => [
          {
            id: 's1',
            name: 'Q1 Survey',
            audience: 'all',
            createdAt: new Date('2026-01-01'),
            deadline: new Date('2026-01-15'),
            isAnonymous: true,
            status: 'ACTIVE',
            workspaceId: 'w1',
            responses: [
              {
                id: 'r1',
                score: 10,
                sentiment: 'positive',
                comments: 'Great team!',
                createdAt: new Date(),
                employee: {
                  firstName: 'John',
                  lastName: 'Doe',
                  department: { name: 'Engineering' },
                },
                survey: { name: 'Q1 Survey', isAnonymous: true },
              },
              {
                id: 'r2',
                score: 5,
                sentiment: 'negative',
                comments: 'Too many meetings',
                createdAt: new Date(),
                employee: {
                  firstName: 'Jane',
                  lastName: 'Smith',
                  department: { name: 'Sales' },
                },
                survey: { name: 'Q1 Survey', isAnonymous: true },
              },
            ],
          },
        ]),
      },
    };

    const summary = await pulseSurveysService.getSummary('ws1', db);
    expect(summary.engagementScore).toBe(75); // average of 10 and 5 is 7.5, * 10 is 75
    expect(summary.activeSurveys).toBe(1);
    expect(summary.comments.length).toBe(2);
    expect(summary.comments[0].author).toBe('Anonymous'); // isAnonymous is true
  });
});

describe('pulseSurveyResponsesService', () => {
  it('create response computes sentiment and saves correctly', async () => {
    const db: any = {
      employee: {
        findFirst: mock(async () => ({ id: 'emp1' })),
      },
      teamPulseSurvey: {
        findFirst: mock(async () => ({ id: 's1', status: 'ACTIVE', deadline: new Date(Date.now() + 86_400_000) })),
      },
      teamPulseResponse: {
        findFirst: mock(async () => null),
        create: mock(async (opts: any) => ({
          id: 'r1',
          ...opts.data,
        })),
      },
    };

    const res = await pulseSurveyResponsesService.create(
      {
        surveyId: 's1',
        userId: 'u1',
        score: 9,
        comment: 'Excellent place to work',
      },
      'ws1',
      db,
    );

    expect(res.id).toBeTypeOf('string');
    expect(res.score).toBe(9);
    expect(res.sentiment).toBe('positive'); // score >= 9 is positive
    expect(res.comments).toBe('Excellent place to work');
  });
});
