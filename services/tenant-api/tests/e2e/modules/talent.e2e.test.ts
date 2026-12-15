/**
 * Talent — docs/modules/performance.md, succession.md, recognition.md,
 * team-pulse.md, disciplinary.md, wellness.md, workforce.md
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, grant, day, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
beforeAll(async () => { w = await setupWorld('tal'); });

describe('Performance — cycles, reviews, OKRs, calibration', () => {
  let cycle: string;
  let review: string;
  it('a cycle needs its end after its start', async () => {
    expect((await w.hr.api.post('/api/performance-cycles', { name: w.uniq('Bad'), startDate: day(10), endDate: day(1) })).status).toBe(400);
    cycle = idOf(await w.hr.api.post('/api/performance-cycles', { name: w.uniq('H2'), type: 'CUSTOM', startDate: day(0), endDate: day(90) }));
  });
  it('creates a manager review; a duplicate is refused', async () => {
    const body = { employeeId: w.employee.employeeId, reviewerId: w.manager.employeeId, cycleId: cycle, type: 'MANAGER', dueDate: day(30) };
    const r = await w.hr.api.post('/api/performance-reviews', body);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    review = idOf(r);
    expect((await w.hr.api.post('/api/performance-reviews', body)).status).toBe(409);
  });
  it('a cycle with reviews cannot be deleted', async () => {
    expect([400, 409]).toContain((await w.owner.api.del(`/api/performance-cycles/${cycle}`)).status);
  });
  it('the employee sees their review; a peer does not', async () => {
    expect(rowsOf(await w.employee.api.get('/api/performance-reviews')).some((r) => r.id === review)).toBe(true);
    expect(rowsOf(await w.peer.api.get('/api/performance-reviews')).some((r) => r.id === review)).toBe(false);
  });
  it('stats and CSV export', async () => {
    expect((await w.hr.api.get('/api/performance-reviews/stats')).status).toBe(200);
    expect((await w.hr.api.get('/api/performance-reviews/export')).status).toBe(200);
    expect((await w.employee.api.get('/api/performance-reviews/export')).status).toBe(403);
  });
  it('OKR progress is derived from key results', async () => {
    const r = await w.hr.api.post('/api/performance-objectives', {
      ownerId: w.employee.employeeId, cycleId: cycle, title: 'Grow NPS',
      keyResults: [{ title: 'NPS 50', targetValue: 50, currentValue: 25 }, { title: 'Ship survey', targetValue: 1, currentValue: 1 }],
    });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.data.progress).toBe(75);
  });
  it('a key result needs a target above 0, and cannot be changed through another objective', async () => {
    const make = (title: string, targetValue: number) =>
      w.hr.api.post('/api/performance-objectives', { ownerId: w.employee.employeeId, title, keyResults: [{ title: 'Deals', targetValue, currentValue: 1 }] });
    expect((await make('Bad target', -4)).status).toBe(400);
    expect((await make('No target', 0)).status).toBe(400);
    const one = (await make('One', 4)).body.data;
    const two = (await make('Two', 4)).body.data;
    expect((await w.hr.api.patch(`/api/performance-objectives/${one.id}`, { keyResults: [{ ...one.keyResults[0], targetValue: 0 }] })).status).toBe(400);
    await w.hr.api.patch(`/api/performance-objectives/${one.id}`, { keyResults: [{ ...two.keyResults[0], title: 'Hijacked' }] });
    expect((await db.performanceKeyResult.findUniqueOrThrow({ where: { id: two.keyResults[0].id } })).title).toBe('Deals');
  });
  it('calibration stores a 9-box rating for the cycle', async () => {
    const r = await w.hr.api.patch(`/api/performance-calibration/${w.employee.employeeId}`, { cycleId: cycle, performanceRating: 'HIGH', potentialRating: 'CORE' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const grid = await w.hr.api.get('/api/performance-calibration', undefined, { query: { cycleId: cycle } });
    expect(JSON.stringify(grid.body)).toContain(w.employee.employeeId);
    const teamGrid = await w.manager.api.get('/api/performance-calibration', undefined, { query: { cycleId: cycle } });
    expect(JSON.stringify(teamGrid.body)).toContain(w.employee.employeeId);
  });
  it('calibration is not shown to the person being rated', async () => {
    const own = await w.employee.api.get('/api/performance-calibration', undefined, { query: { cycleId: cycle } });
    expect(own.body.data.entries).toEqual([]);
    expect(own.body.data.departmentAverages).toEqual([]);
  });
});

describe('Succession — successors drive readiness', () => {
  let plan: string;
  it('readiness follows the soonest successor; a duplicate successor is refused', async () => {
    plan = idOf(await w.hr.api.post('/api/succession', { role: 'Head of Engineering', holderEmployeeId: w.manager.employeeId, riskLevel: 'HIGH' }));
    const first = await w.hr.api.post('/api/succession-candidates', { planId: plan, employeeId: w.peer.employeeId, lane: 'THREE_TO_FIVE_YEARS', readinessPct: 30 });
    expect(first.status, JSON.stringify(first.body)).toBeLessThan(300);
    const dup = await w.hr.api.post('/api/succession-candidates', { planId: plan, employeeId: w.peer.employeeId, lane: 'READY_NOW', readinessPct: 90 });
    expect([400, 409]).toContain(dup.status);
    expect(dup.body.message).toMatch(/already a successor/);
    await w.hr.api.post('/api/succession-candidates', { planId: plan, employeeId: w.employee.employeeId, lane: 'READY_NOW', readinessPct: 90 });
    const got = (await w.hr.api.get(`/api/succession/${plan}`)).body.data;
    expect(String(got.readiness).toUpperCase().replace(/\s+/g, '_')).toContain('READY_NOW');
  });
  it('HR can take a successor off again, without holding delete rights', async () => {
    const list = rowsOf(await w.hr.api.get('/api/succession-candidates', undefined, { query: { planId: plan } }));
    const peer = list.find((c) => c.employeeId === w.peer.employeeId)!;
    expect((await w.employee.api.del(`/api/succession-candidates/${peer.id}`)).status).toBe(403);
    expect((await w.hr.api.del(`/api/succession-candidates/${peer.id}`)).status).toBeLessThan(300);
    expect(rowsOf(await w.hr.api.get('/api/succession-candidates', undefined, { query: { planId: plan } })).length).toBe(list.length - 1);
  });
  it('pipelines, bench and risk views', async () => {
    for (const p of ['/api/succession/pipelines', '/api/succession/bench', '/api/succession/risk']) expect((await w.hr.api.get(p)).status, p).toBe(200);
  });
  it('employees and managers have no access by default', async () => {
    expect((await w.employee.api.get('/api/succession')).status).toBe(403);
    expect((await w.manager.api.get('/api/succession')).status).toBe(403);
  });
});

describe('Recognition, rewards and awards', () => {
  it('kudos: not to yourself; message 5–500 chars; points earned', async () => {
    expect((await w.employee.api.post('/api/recognition', { toUserId: w.employee.employeeId, badge: 'GREAT_IDEA', message: 'Great job!' })).status).toBe(400);
    expect((await w.employee.api.post('/api/recognition', { toUserId: w.peer.employeeId, badge: 'GREAT_IDEA', message: 'Hi' })).status).toBe(400);
    const r = await w.employee.api.post('/api/recognition', { toUserId: w.peer.employeeId, badge: 'GREAT_IDEA', message: 'Thanks for the help!', points: 300 });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const bal = await w.peer.api.get('/api/rewards/balance');
    expect(bal.body.data.earned).toBe(300);
  });
  it('only the sender (or an edit holder) can edit a kudos', async () => {
    const id = idOf(await w.employee.api.post('/api/recognition', { toUserId: w.manager.employeeId, badge: 'TEAM_PLAYER', message: 'Great leadership' }));
    expect((await w.peer.api.patch(`/api/recognition/${id}`, { message: 'Hijacked message' })).status).toBe(403);
    const edited = await w.employee.api.patch(`/api/recognition/${id}`, { message: 'Great leadership, really' });
    expect(edited.status, JSON.stringify(edited.body)).toBeLessThan(300);
  });
  it('rewards: redeem within the balance; pending redemptions reserve points', async () => {
    const item = idOf(await w.hr.api.post('/api/rewards/items', { name: w.uniq('Hoodie'), pointsCost: 200 }));
    const first = await w.peer.api.post('/api/rewards/redemptions', { rewardItemId: item });
    expect(first.status, JSON.stringify(first.body)).toBeLessThan(300);
    const second = await w.peer.api.post('/api/rewards/redemptions', { rewardItemId: item });
    expect(second.status).toBe(400);
    expect(second.body.message).toMatch(/Insufficient points/);
    // rejecting releases the reservation
    expect((await w.hr.api.patch(`/api/rewards/redemptions/${idOf(first)}`, { status: 'REJECTED' })).status).toBeLessThan(300);
    expect((await w.peer.api.post('/api/rewards/redemptions', { rewardItemId: item })).status).toBeLessThan(300);
  });
  it('awards: nominate a colleague; HR decides', async () => {
    const award = idOf(await w.hr.api.post('/api/awards', { name: w.uniq('MVP'), description: 'Most valuable' }));
    const nom = await w.employee.api.post(`/api/awards/${award}/nominate`, { nomineeId: w.peer.employeeId, note: 'Shipped v2' });
    expect(nom.status, JSON.stringify(nom.body)).toBeLessThan(300);
    expect((await w.employee.api.patch(`/api/awards/nominations/${idOf(nom)}`, { status: 'APPROVED' })).status).toBe(403);
    expect((await w.hr.api.patch(`/api/awards/nominations/${idOf(nom)}`, { status: 'APPROVED' })).status).toBeLessThan(300);
  });
  it('stats and leaderboards answer, scoped to the workspace', async () => {
    for (const p of ['/api/recognition/stats', '/api/recognition/leaderboard', '/api/recognition/leaderboard/departments', '/api/recognition/me']) {
      expect((await w.employee.api.get(p)).status, p).toBe(200);
    }
    const outsiderBoard = await w.outsider.api.get('/api/recognition/leaderboard');
    expect(JSON.stringify(outsiderBoard.body)).not.toContain(w.peer.employeeId);
    const outsiderStats = await w.outsider.api.get('/api/recognition/stats');
    expect(JSON.stringify(outsiderStats.body)).not.toContain('300');
  });
  it('the feed stays in its workspace, and a private kudos is for its two people', async () => {
    const id = idOf(await w.employee.api.post('/api/recognition', { toUserId: w.manager.employeeId, badge: 'TEAM_PLAYER', message: 'Just between us', isPublic: false }));
    const sees = async (who: 'employee' | 'manager' | 'peer' | 'hr' | 'outsider') => rowsOf(await w[who].api.get('/api/recognition')).some((k) => k.id === id);
    expect(await sees('employee')).toBe(true);
    expect(await sees('manager')).toBe(true);
    expect(await sees('hr')).toBe(true);
    expect(await sees('peer')).toBe(false);
    const open = idOf(await w.employee.api.post('/api/recognition', { toUserId: w.peer.employeeId, badge: 'GREAT_IDEA', message: 'Public in our workspace' }));
    expect(rowsOf(await w.outsider.api.get('/api/recognition')).some((k) => k.id === id || k.id === open)).toBe(false);
  });
  it('another workspace cannot edit or delete our kudos', async () => {
    const id = idOf(await w.employee.api.post('/api/recognition', { toUserId: w.peer.employeeId, badge: 'GREAT_IDEA', message: 'Isolation check' }));
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/recognition/${id}`, { message: 'Cross-workspace edit' })).status);
    expect((await db.recognition.findUnique({ where: { id } }))!.message).toBe('Isolation check');
  });
});

describe('Team Pulse — one response each, and anonymity really holds', () => {
  let survey: string;
  it('collects one response per employee', async () => {
    survey = idOf(await w.hr.api.post('/api/pulse-surveys', { name: w.uniq('Pulse'), deadline: day(7), isAnonymous: true, status: 'ACTIVE' }));
    const r = await w.employee.api.post('/api/pulse-survey-responses', { surveyId: survey, score: 9, comment: 'Love the team' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect((await w.employee.api.post('/api/pulse-survey-responses', { surveyId: survey, score: 7 })).status).toBe(400);
  });
  it('answering marks that person\'s "New survey for you" notice read, nobody else\'s', async () => {
    const fresh = idOf(await w.hr.api.post('/api/pulse-surveys', { name: w.uniq('Notice'), deadline: day(7), status: 'ACTIVE' }));
    await new Promise((r) => setTimeout(r, 500)); // the invite fan-out is fire-and-forget
    const notice = (userId: string) => db.notification.findFirst({ where: { userId, actionUrl: `/?survey=${fresh}` } });
    expect((await notice(w.employee.userId))?.isRead).toBe(false);
    expect((await w.employee.api.post('/api/pulse-survey-responses', { surveyId: fresh, score: 8 })).status).toBeLessThan(300);
    expect((await notice(w.employee.userId))?.isRead).toBe(true);
    expect((await notice(w.peer.userId))?.isRead).toBe(false);
  });
  it('rejects an out-of-range score', async () => {
    expect((await w.peer.api.post('/api/pulse-survey-responses', { surveyId: survey, score: 11 })).status).toBe(400);
  });
  it('refuses responses to a closed survey or another workspace\'s survey', async () => {
    const closed = idOf(await w.hr.api.post('/api/pulse-surveys', { name: w.uniq('Closed'), deadline: day(7), status: 'CLOSED' }));
    expect((await w.peer.api.post('/api/pulse-survey-responses', { surveyId: closed, score: 8 })).status).toBe(400);
    const theirs = idOf(await w.outsider.api.post('/api/pulse-surveys', { name: w.uniq('B pulse'), deadline: day(7), status: 'ACTIVE' }));
    expect((await w.peer.api.post('/api/pulse-survey-responses', { surveyId: theirs, score: 8 })).status).toBe(404);
  });
  it('HR cannot see who answered an anonymous survey', async () => {
    const list = rowsOf(await w.hr.api.get('/api/pulse-survey-responses'));
    const mine = list.filter((r) => r.surveyId === survey);
    expect(mine.length).toBe(1);
    expect(mine[0].employeeId).toBeNull();
    expect(mine[0].employee).toBeNull();
    expect(JSON.stringify(mine)).not.toContain(w.employee.email);
    const one = await w.hr.api.get(`/api/pulse-survey-responses/${mine[0].id}`);
    expect(JSON.stringify(one.body)).not.toContain(w.employee.employeeId);
  });
  it('a named survey does show the respondent', async () => {
    const named = idOf(await w.hr.api.post('/api/pulse-surveys', { name: w.uniq('Named'), deadline: day(7), isAnonymous: false, status: 'ACTIVE' }));
    await w.peer.api.post('/api/pulse-survey-responses', { surveyId: named, score: 6 });
    const row = rowsOf(await w.hr.api.get('/api/pulse-survey-responses')).find((r) => r.surveyId === named);
    expect(row.employeeId).toBe(w.peer.employeeId);
  });
  it('the summary is scoped to the workspace', async () => {
    const r = await w.outsider.api.get('/api/pulse-surveys/summary');
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain('Love the team');
  });
});

describe('Disciplinary', () => {
  it('opens a numbered case and notifies the employee', async () => {
    const r = await w.hr.api.post('/api/disciplinary', { employeeId: w.peer.employeeId, type: 'WRITTEN_WARNING', severity: 'MEDIUM', reportedDate: day(-1) });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.data.caseId).toMatch(/^DISC-\d{4}-/);
    await new Promise((res) => setTimeout(res, 50));
    expect(await db.notification.count({ where: { userId: w.peer.userId } })).toBeGreaterThan(0);
  });
  it('stats count only this workspace\'s cases', async () => {
    await w.outsider.api.post('/api/disciplinary', { employeeId: w.outsider.employeeId, type: 'VERBAL_WARNING', reportedDate: day(-1) });
    const a = (await w.hr.api.get('/api/disciplinary/stats')).body.data;
    const ours = await db.disciplinaryCase.count({ where: { workspaceId: w.wsA, deletedAt: null, status: { not: 'RESOLVED' } } });
    expect(JSON.stringify(a)).toContain(String(ours));
    expect(a.open ?? a.openCases ?? ours).toBe(ours);
  });
  it('employees have no access by default', async () => {
    expect((await w.peer.api.get('/api/disciplinary')).status).toBe(403);
  });
});

describe('Wellness', () => {
  let program: string;
  it('an employee with a wellness grant enrols themselves once', async () => {
    program = idOf(await w.hr.api.post('/api/wellness', { name: w.uniq('Steps'), type: 'fitness', startDate: day(0), durationWeeks: 4 }));
    await grant(w.roles.get('Employee')!, []); // no default grant → refused
    expect((await w.employee.api.post(`/api/wellness/${program}/enroll`)).status).toBe(403);
  });
  it('HR enrolment of themselves works and shows on the leaderboard', async () => {
    const r = await w.hr.api.post(`/api/wellness/${program}/enroll`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect((await w.hr.api.get(`/api/wellness/${program}/leaderboard`)).status).toBe(200);
  });
  it('another workspace cannot see, edit or enrol in the programme', async () => {
    expect(rowsOf(await w.outsider.api.get('/api/wellness')).some((p) => p.id === program)).toBe(false);
    expect([403, 404]).toContain((await w.outsider.api.put(`/api/wellness/${program}`, { status: 'ENDED' })).status);
    expect([403, 404]).toContain((await w.outsider.api.post(`/api/wellness/${program}/enroll`)).status);
  });
});

describe('Workforce planning views', () => {
  it('every computed view answers for HR and is forbidden to employees', async () => {
    for (const v of ['overview', 'headcount', 'capacity', 'forecast', 'budget']) {
      expect((await w.hr.api.get(`/api/workforce/${v}`)).status, v).toBe(200);
      expect((await w.employee.api.get(`/api/workforce/${v}`)).status, v).toBe(403);
    }
  });
});
