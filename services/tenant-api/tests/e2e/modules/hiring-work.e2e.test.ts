/**
 * Hiring + Work — docs/modules/job.md, interviews.md, projects.md,
 * communication.md, announcements.md
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { setupWorld, db, request, emailsTo, day, grant, type World } from '../harness';
import { idOf, rowsOf } from '../crud';
import { publishDueAnnouncements } from '../../../src/services/announcementNotifier';

let w: World;
let originalDefaultWorkspaceIds: string[] = [];
beforeAll(async () => {
  w = await setupWorld('hw');
  originalDefaultWorkspaceIds = (await db.workspace.findMany({ where: { isDefault: true }, select: { id: true } })).map((row) => row.id);
});
afterAll(async () => {
  await db.workspace.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  if (originalDefaultWorkspaceIds.length) {
    await db.workspace.updateMany({ where: { id: { in: originalDefaultWorkspaceIds } }, data: { isDefault: true } });
  }
});

describe('Public Career API (job board)', () => {
  let secret: string;
  let jobId: string;
  beforeAll(async () => {
    // The Career API serves the tenant's default workspace.
    await db.workspace.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
    await db.workspace.update({ where: { id: w.wsA }, data: { isDefault: true } });
    jobId = idOf(await w.hr.api.post('/api/jobs', { title: w.uniq('Platform Engineer'), status: 'OPEN', salaryMin: 80000, salaryMax: 120000 }));
  });

  it('settings load, and rotating issues a secret shown once', async () => {
    expect((await w.hr.api.get('/api/settings/job-board')).status).toBe(200);
    const r = await w.hr.api.post('/api/settings/job-board/rotate-apply-secret');
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    secret = r.body.data.applySecret;
    expect(secret).toMatch(/^wjb_/);
    expect(JSON.stringify((await w.hr.api.get('/api/settings/job-board')).body)).not.toContain(secret);
  });
  it('CORS origins: valid https origins are saved; paths, wildcards and plain http are refused', async () => {
    expect((await w.hr.api.put('/api/settings/job-board/cors-origins', { origins: ['https://careers.example.com'] })).status).toBe(200);
    for (const bad of ['https://x.com/jobs', 'http://example.com', '*']) {
      expect((await w.hr.api.put('/api/settings/job-board/cors-origins', { origins: [bad] })).status, bad).toBe(400);
    }
  });
  it('lists only OPEN jobs whose deadline has not passed', async () => {
    const closed = idOf(await w.hr.api.post('/api/jobs', { title: w.uniq('Closed role'), status: 'CLOSED' }));
    const expired = idOf(await w.hr.api.post('/api/jobs', { title: w.uniq('Expired role'), status: 'OPEN', deadline: day(-1) }));
    const list = await request('GET', '/api/public/jobs/v1/listings', undefined, { token: null });
    expect(list.status, JSON.stringify(list.body)).toBe(200);
    const ids = rowsOf(list).map((j) => j.id);
    expect(ids).toContain(jobId);
    expect(ids).not.toContain(closed);
    expect(ids).not.toContain(expired);
    expect((await request('GET', `/api/public/jobs/v1/listings/${closed}`, undefined, { token: null })).status).toBe(404);
  });
  it('a CORS preflight from an allowed origin is accepted', async () => {
    const r = await request('OPTIONS', '/api/public/jobs/v1/listings', undefined, { token: null, headers: { Origin: 'https://careers.example.com', 'Access-Control-Request-Method': 'GET' } });
    expect(r.headers.get('access-control-allow-origin')).toBe('https://careers.example.com');
  });
  it('applying needs the secret, is checked before the body, and lands in the pipeline once', async () => {
    const app = { jobId, candidateName: 'Linus T', candidateEmail: `linus.${w.run}@example.com` };
    expect((await request('POST', '/api/public/jobs/v1/applications', app, { token: null })).status).toBe(401);
    expect((await request('POST', '/api/public/jobs/v1/applications', {}, { token: null })).status).toBe(401);
    const ok = await request('POST', '/api/public/jobs/v1/applications', app, { token: null, headers: { 'X-Job-Board-Apply-Secret': secret } });
    expect(ok.status, JSON.stringify(ok.body)).toBeLessThan(300);
    const dup = await request('POST', '/api/public/jobs/v1/applications', app, { token: null, headers: { Authorization: `Bearer ${secret}` } });
    expect(dup.status).toBe(409);
    const pipeline = rowsOf(await w.hr.api.get('/api/job-applications', undefined, { query: { jobId } }));
    expect(pipeline.some((a) => a.candidateEmail === app.candidateEmail)).toBe(true);
  });
  it('a rotated secret invalidates the old one', async () => {
    await w.hr.api.post('/api/settings/job-board/rotate-apply-secret');
    const r = await request('POST', '/api/public/jobs/v1/applications', { jobId, candidateName: 'X', candidateEmail: `x.${w.run}@example.com` }, { token: null, headers: { 'X-Job-Board-Apply-Secret': secret } });
    expect(r.status).toBe(401);
  });
});

describe('Hiring pipeline', () => {
  let job: string;
  it('moves a candidate across stages; HIRED stamps hiredAt', async () => {
    job = idOf(await w.hr.api.post('/api/jobs', { title: w.uniq('Designer') }));
    const cand = idOf(await w.hr.api.post('/api/job-applications', { jobId: job, candidateName: 'Ada', candidateEmail: 'ada@x.com' }));
    for (const stage of ['SCREENING', 'INTERVIEW', 'OFFER', 'HIRED']) {
      const r = await w.hr.api.patch(`/api/job-applications/${cand}`, { stage });
      expect(r.status, `${stage} ${JSON.stringify(r.body)}`).toBeLessThan(300);
    }
    expect((await db.jobApplication.findUnique({ where: { id: cand } }))!.hiredAt).not.toBeNull();
  });
  it('a candidate can move to another job; a bad score or resume link is refused', async () => {
    const [from, to] = await Promise.all(['Cook', 'Baker'].map(async (title) => idOf(await w.hr.api.post('/api/jobs', { title: w.uniq(title) }))));
    const body = { jobId: from, candidateName: 'Bo', candidateEmail: 'bo@x.com' };
    expect((await w.hr.api.post('/api/job-applications', { ...body, score: 150 })).status).toBe(400);
    expect((await w.hr.api.post('/api/job-applications', { ...body, resumeUrl: 'javascript:alert(1)' })).status).toBe(400);
    const made = await w.hr.api.post('/api/job-applications', { ...body, score: '', resumeUrl: 'tenants/acme/resumes/cv.pdf' });
    expect(made.body.data).toMatchObject({ score: null, resumeUrl: '/api/uploads/tenants/acme/resumes/cv.pdf' });
    expect((await w.hr.api.patch(`/api/job-applications/${idOf(made)}`, { jobId: to })).body.data.jobId).toBe(to);
    await w.hr.api.post('/api/job-applications', body);
    expect((await w.hr.api.patch(`/api/job-applications/${idOf(made)}`, { jobId: from })).status).toBe(400);
  });
  it('a job template creates a real job', async () => {
    const tpl = idOf(await w.hr.api.post('/api/job-templates', { title: w.uniq('SRE template'), location: 'Remote' }));
    const r = await w.hr.api.post(`/api/job-templates/${tpl}/apply`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const job = await w.hr.api.get(`/api/jobs/${r.body.data.jobId}`);
    expect(job.body.data.location).toBe('Remote');
  });
  it('employees and managers have no hiring access by default', async () => {
    expect((await w.employee.api.get('/api/jobs')).status).toBe(403);
    expect((await w.manager.api.get('/api/interviews')).status).toBe(403);
  });
});

describe('Projects & tasks', () => {
  let project: string;
  let task: string;
  it('the creator is enrolled as a member', async () => {
    const r = await w.hr.api.post('/api/projects', { name: w.uniq('Website'), memberIds: [] });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    project = idOf(r);
    expect(r.body.data.memberIds).toContain(w.hr.employeeId);
  });
  it('adding a member notifies them; adding twice is refused; another workspace\'s employee is refused', async () => {
    const r = await w.hr.api.post(`/api/projects/${project}/members`, { employeeId: w.employee.employeeId });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    await new Promise((res) => setTimeout(res, 300));
    expect(await db.notification.count({ where: { userId: w.employee.userId } })).toBeGreaterThan(0);
    expect((await w.hr.api.post(`/api/projects/${project}/members`, { employeeId: w.employee.employeeId })).status).toBe(409);
    expect([400, 404]).toContain((await w.hr.api.post(`/api/projects/${project}/members`, { employeeId: w.outsider.employeeId })).status);
  });
  it('a new project comes back editable, and leavers cannot be put on projects or tasks', async () => {
    const made = await w.hr.api.post('/api/projects', { name: w.uniq('Handover') });
    expect(made.body.data.canEdit).toBe(true);
    const { departmentId } = await db.employee.findUniqueOrThrow({ where: { id: w.employee.employeeId }, select: { departmentId: true } });
    const leaver = await db.employee.create({
      data: {
        workspaceId: w.wsA, firstName: 'Gone', lastName: 'Already', email: `gone-${w.run}@e2e.test`, phone: '+1 555 0199',
        departmentId, jobTitle: 'Tester', location: 'HQ', status: 'TERMINATED', startDate: new Date('2024-01-01'),
      },
    });
    expect((await w.hr.api.post(`/api/projects/${project}/members`, { employeeId: leaver.id })).status).toBe(400);
    expect((await w.hr.api.post('/api/projects', { name: w.uniq('Late'), memberIds: [leaver.id] })).status).toBe(400);
    expect((await w.hr.api.post('/api/tasks', { projectId: project, title: 'Nope', assigneeIds: [leaver.id] })).status).toBe(400);
  });
  it('the last owner cannot be removed', async () => {
    const r = await w.hr.api.del(`/api/projects/${project}/members/${w.hr.employeeId}`);
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/only project owner/);
  });
  it('a task with assignees emails them', async () => {
    const r = await w.hr.api.post('/api/tasks', { projectId: project, title: 'Design homepage', assigneeIds: [w.employee.employeeId] });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    task = idOf(r);
    expect((await emailsTo(w.employee.email, /task/i)).length).toBeGreaterThan(0);
  });
  it('comments: only the author can delete theirs', async () => {
    const c = await w.hr.api.post(`/api/tasks/${task}/comments`, { content: 'First draft attached' });
    expect(c.status, JSON.stringify(c.body)).toBeLessThan(300);
    const commentId = c.body.data.id ?? c.body.data.comments?.at(-1)?.id;
    await grant(w.roles.get('People Manager')!, [{ module: 'projects', action: 'edit', scope: 'team' }]);
    expect((await w.manager.api.del(`/api/tasks/${task}/comments/${commentId}`)).status).toBe(403);
    expect((await w.hr.api.del(`/api/tasks/${task}/comments/${commentId}`)).status).toBeLessThan(300);
  });
  it('kanban columns save', async () => {
    const r = await w.hr.api.patch(`/api/projects/${project}/kanban-columns`, { kanbanColumns: [{ id: 'todo', title: 'To do' }, { id: 'done', title: 'Done' }] });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  });
  it('another workspace cannot see the project or its tasks', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/projects/${project}`)).status);
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/tasks/${task}`)).status);
  });
});

describe('Communication', () => {
  let group: string;
  it('every default role can chat; running other people\'s channels stays with HR', async () => {
    for (const who of [w.employee, w.manager, w.hr, w.owner]) {
      expect((await who.api.get('/api/communication/messages/direct/threads')).status).toBe(200);
    }
    const g = idOf(await w.employee.api.post('/api/communication/groups', { name: w.uniq('Mine'), memberIds: [w.peer.userId] }));
    expect((await w.employee.api.put(`/api/communication/groups/${g}`, { description: 'Ours' })).status).toBe(200);
    expect((await w.peer.api.put(`/api/communication/groups/${g}`, { name: 'Taken' })).status).toBe(403);
    expect((await w.peer.api.del(`/api/communication/groups/${g}`)).status).toBe(403);
    expect((await w.hr.api.put(`/api/communication/groups/${g}`, { description: 'Checked' })).status).toBe(200);
    expect((await w.employee.api.del(`/api/communication/messages/direct/${w.peer.userId}`)).status).toBe(403);
    expect((await w.employee.api.del(`/api/communication/groups/${g}`)).status).toBe(200);
  });
  it('chat stays inside the workspace', async () => {
    expect((await w.employee.api.post('/api/communication/messages', { receiverId: w.outsider.userId, content: 'Hi' })).status).toBeGreaterThanOrEqual(400);
    const people = (await w.employee.api.get('/api/communication/teammates')).body.data.map((p: { id: string }) => p.id);
    expect(people).toContain(w.manager.userId);
    expect(people).not.toContain(w.outsider.userId);
  });
  it('an ordinary channel cannot pose as a department channel', async () => {
    const g = idOf(await w.employee.api.post('/api/communication/groups', { name: w.uniq('Pose'), departmentId: w.dept.sales, channelType: 'DEPARTMENT' }));
    expect(await db.group.findUniqueOrThrow({ where: { id: g } })).toMatchObject({ departmentId: null, channelType: 'CUSTOM' });
  });
  it('direct messages: send, read, thread', async () => {
    const r = await w.employee.api.post('/api/communication/messages', { receiverId: w.manager.userId, content: 'Hello!' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const thread = await w.manager.api.get(`/api/communication/messages/direct/${w.employee.userId}`);
    expect(JSON.stringify(thread.body)).toContain('Hello!');
  });
  it('a message goes to a user or a group, not both, and is not empty', async () => {
    expect((await w.employee.api.post('/api/communication/messages', { receiverId: w.manager.userId, groupId: 'x', content: 'hi' })).status).toBe(400);
    expect((await w.employee.api.post('/api/communication/messages', { receiverId: w.manager.userId, content: '' })).status).toBe(400);
  });
  it('groups: creator is admin; non-admins cannot add members; opening a group works', async () => {
    const r = await w.employee.api.post('/api/communication/groups', { name: w.uniq('Lunch'), memberIds: [w.manager.userId] });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    group = idOf(r);
    const opened = await w.employee.api.get(`/api/communication/groups/${group}`);
    expect(opened.status, JSON.stringify(opened.body)).toBe(200);
    expect((await w.manager.api.post(`/api/communication/groups/${group}/members`, { userId: w.peer.userId })).status).toBe(403);
    expect((await w.employee.api.post(`/api/communication/groups/${group}/members`, { userId: w.peer.userId })).status).toBeLessThan(300);
    expect((await w.employee.api.post(`/api/communication/groups/${group}/members`, { userId: w.outsider.userId })).status).toBe(403);
    expect((await w.employee.api.del(`/api/communication/groups/${group}/members/${w.peer.userId}`)).status).toBe(200);
    expect((await w.employee.api.del(`/api/communication/groups/${group}/members/${w.peer.userId}`)).status).toBe(403);
  });
  it('the channel list carries the last message and what each member has not read', async () => {
    type Row = { id: string; unreadCount: number; lastMessage: { content: string; senderId: string } | null };
    const g = idOf(await w.employee.api.post('/api/communication/groups', { name: w.uniq('Unread'), memberIds: [w.manager.userId] }));
    const row = async (who: typeof w.employee): Promise<Row> =>
      (await who.api.get('/api/communication/groups')).body.data.find((r: Row) => r.id === g);
    expect(await row(w.manager)).toMatchObject({ unreadCount: 0, lastMessage: null });

    for (const content of ['First', 'Second']) await w.employee.api.post('/api/communication/messages', { groupId: g, content });
    expect(await row(w.manager)).toMatchObject({ unreadCount: 2, lastMessage: { content: 'Second', senderId: w.employee.userId } });
    expect((await row(w.employee)).unreadCount).toBe(0);

    // Someone added later isn't behind on what was said before they came.
    await w.employee.api.post(`/api/communication/groups/${g}/members`, { userId: w.peer.userId });
    expect((await row(w.peer)).unreadCount).toBe(0);

    expect((await w.manager.api.patch(`/api/communication/groups/${g}/read`)).status).toBe(200);
    expect((await row(w.manager)).unreadCount).toBe(0);
  });
  it('when the only admin leaves a channel, someone else can manage it', async () => {
    const g = idOf(await w.employee.api.post('/api/communication/groups', { name: w.uniq('Leaving'), memberIds: [w.manager.userId, w.outsider.userId] }));
    expect(await db.groupMember.count({ where: { groupId: g } })).toBe(2);
    expect(await db.notification.count({ where: { userId: w.outsider.userId, actionUrl: { contains: g } } })).toBe(0);
    expect((await w.employee.api.del(`/api/communication/groups/${g}/members/${w.employee.userId}`)).status).toBe(200);
    expect((await db.groupMember.findFirstOrThrow({ where: { groupId: g } })).role).toBe('admin');
  });
  it('a non-member cannot open the group; another workspace cannot either', async () => {
    expect((await w.hr.api.get(`/api/communication/groups/${group}`)).status).toBe(404);
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/communication/groups/${group}`)).status);
  });
  it('an alert reaches people; drafts and later posts stay out of the alert feed', async () => {
    const title = w.uniq('Drill');
    const draft = idOf(await w.hr.api.post('/api/announcements', { title: w.uniq('Unfinished'), status: 'DRAFT' }));
    const r = await w.hr.api.post('/api/communication/alerts', { title, body: 'At 3 pm' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const ids = (await w.hr.api.get('/api/communication/alerts')).body.data.map((a: { id: string }) => a.id);
    expect(ids).toContain(idOf(r));
    expect(ids).not.toContain(draft);
    await new Promise((res) => setTimeout(res, 150));
    expect(await db.notification.count({ where: { userId: w.peer.userId, message: { contains: title } } })).toBe(1);
  });
  it('department channel only for members of that department', async () => {
    expect((await w.employee.api.post(`/api/communication/groups/channel/department/${w.dept.engineering}`)).status).toBeLessThan(300);
    expect([400, 403]).toContain((await w.employee.api.post(`/api/communication/groups/channel/department/${w.dept.sales}`)).status);
  });
});

describe('Announcements', () => {
  it('publishing notifies everyone else in the same workspace only', async () => {
    const before = await db.notification.count({ where: { userId: w.outsider.userId } });
    const r = await w.hr.api.post('/api/announcements', { title: w.uniq('Launch'), body: 'We shipped!', status: 'PUBLISHED' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    await new Promise((res) => setTimeout(res, 100));
    expect(await db.notification.count({ where: { userId: w.peer.userId } })).toBeGreaterThan(0);
    expect(await db.notification.count({ where: { userId: w.outsider.userId } })).toBe(before);
  });
  it('a scheduled post alerts its audience once, when its date arrives', async () => {
    const title = w.uniq('Scheduled');
    const publishDate = new Date(Date.now() + 60 * 60 * 1000);
    const id = idOf(await w.hr.api.post('/api/announcements', { title, body: 'Soon', status: 'SCHEDULED', publishDate: publishDate.toISOString() }));
    const alerts = (userId: string) => db.notification.count({ where: { userId, message: { contains: title } } });

    await publishDueAnnouncements(db);
    expect(await alerts(w.peer.userId)).toBe(0);

    // Two servers reaching the same minute must not alert twice.
    const due = new Date(publishDate.getTime() + 1000);
    await Promise.all([publishDueAnnouncements(db, due), publishDueAnnouncements(db, due)]);
    await publishDueAnnouncements(db, due);
    expect((await db.announcement.findUniqueOrThrow({ where: { id } })).status).toBe('PUBLISHED');
    expect(await alerts(w.peer.userId)).toBe(1);
    expect(await alerts(w.hr.userId)).toBe(0);
    expect(await alerts(w.outsider.userId)).toBe(0);
  });
  it('a schedule needs a day still to come, and publishing now is dated now', async () => {
    const api = w.hr.api;
    const past = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const ahead = new Date(Date.now() + 3 * 86_400_000).toISOString();
    expect((await api.post('/api/announcements', { title: w.uniq('Late'), status: 'SCHEDULED', publishDate: past })).status).toBe(400);
    const draft = idOf(await api.post('/api/announcements', { title: w.uniq('Draft'), status: 'DRAFT', publishDate: past }));
    expect((await api.patch(`/api/announcements/${draft}`, { status: 'scheduled' })).status).toBe(400);
    expect((await api.patch(`/api/announcements/${draft}`, { status: 'scheduled', publishDate: ahead })).body.data.status).toBe('scheduled');
    const live = await api.patch(`/api/announcements/${draft}`, { status: 'published', publishDate: ahead });
    expect(Math.abs(Date.now() - new Date(live.body.data.publishDate).getTime())).toBeLessThan(60_000);
  });
  it('a post long past its date goes live without a late alert', async () => {
    const title = w.uniq('Stale');
    const post = await db.announcement.create({ data: { workspaceId: w.wsA, title, body: 'Old', status: 'SCHEDULED', publishDate: new Date(Date.now() - 3 * 86_400_000) } });
    await publishDueAnnouncements(db);
    expect((await db.announcement.findUniqueOrThrow({ where: { id: post.id } })).status).toBe('PUBLISHED');
    expect(await db.notification.count({ where: { message: { contains: title } } })).toBe(0);
  });
  it('readers register views and reactions; analytics reflect them', async () => {
    const id = idOf(await w.hr.api.post('/api/announcements', { title: w.uniq('Engage'), body: 'Read me', status: 'PUBLISHED' }));
    expect((await w.employee.api.post(`/api/announcements/${id}/view`)).status).toBeLessThan(300);
    expect((await w.employee.api.post(`/api/announcements/${id}/react`, { reaction: 'like' })).status).toBeLessThan(300);
    expect((await w.hr.api.get('/api/announcements/analytics')).status).toBe(200);
  });
  it('employees can read but not publish', async () => {
    expect((await w.employee.api.get('/api/announcements')).status).toBe(200);
    expect((await w.employee.api.post('/api/announcements', { title: 'x', body: 'y' })).status).toBe(403);
  });
});
