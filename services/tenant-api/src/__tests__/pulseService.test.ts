import { describe, it, expect, mock } from 'bun:test';
import { pulseService, activePulseSurveyWhere } from '../services/pulseService';

describe('pulseService', () => {
  it('activePulseSurveyWhere includes open surveys', () => {
    const w = activePulseSurveyWhere();
    expect(w.isActive).toBe(true);
    expect((w as any).OR).toBeDefined();
  });

  it('getCurrentForUser returns null survey when none active', async () => {
    const db: any = {
      pulseSurvey: {
        findFirst: mock(async () => null),
      },
    };
    const r = await pulseService.getCurrentForUser(db, 'user-1');
    expect(r.survey).toBeNull();
    expect(r.alreadyResponded).toBe(false);
  });

  it('getCurrentForUser sets alreadyResponded when response exists', async () => {
    const db: any = {
      pulseSurvey: {
        findFirst: mock(async () => ({
          id: 's1',
          title: 'T',
          prompt: 'P',
          closesAt: null,
          createdAt: new Date(),
        })),
      },
      pulseSurveyResponse: {
        findUnique: mock(async () => ({ id: 'r1' })),
      },
    };
    const r = await pulseService.getCurrentForUser(db, 'user-1');
    expect(r.survey?.id).toBe('s1');
    expect(r.alreadyResponded).toBe(true);
  });

  it('getSurveyStats computes eNPS from scores', async () => {
    const db: any = {
      pulseSurvey: {
        findUnique: mock(async () => null),
        findFirst: mock(async () => ({
          id: 's1',
          title: 'T',
          prompt: null,
          isActive: true,
          closesAt: null,
          createdAt: new Date(),
        })),
      },
      pulseSurveyResponse: {
        findMany: mock(async () => [
          { score: 10 },
          { score: 10 },
          { score: 8 },
          { score: 5 },
        ]),
      },
    };
    const stats = await pulseService.getSurveyStats(db, undefined);
    expect(stats.total).toBe(4);
    expect(stats.promoters).toBe(2);
    expect(stats.passives).toBe(1);
    expect(stats.detractors).toBe(1);
    expect(stats.enps).toBe(25);
  });

  it('resolveSurveyIdForResponse returns not_open for inactive survey id', async () => {
    const db: any = {
      pulseSurvey: {
        findFirst: mock(async () => null),
      },
    };
    const r = await pulseService.resolveSurveyIdForResponse(db, 'missing');
    expect(r).toEqual({ error: 'not_open' });
  });
});
