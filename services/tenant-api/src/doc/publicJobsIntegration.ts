/**
 * Live documentation payload for embedding on career sites — no secrets emitted.
 */

export interface PublicJobsIntegrationEnvelope {
  version: string;
  title: string;
  securityRecommendations: string[];
  authentication: {
    listJobsGet: string;
    applyJobsPost: string;
  };
  requiredHeaders: { name: string; description: string }[];
  rateLimits: { scope: string; limit: string; note: string }[];
  endpoints: PublicJobsIntegrationEndpoint[];
}

export interface PublicJobsIntegrationEndpoint {
  id: string;
  method: string;
  path: string;
  summary: string;
  authentication: string;
  queryOrBodySchema: Record<string, string>;
  successResponseShape: Record<string, string>;
  /** Typical HTTP status for success (200 or 201). */
  successStatusCode: number;
  /**
   * Example JSON body for a successful response.
   * Always the standard envelope: { success, message, data } (same keys the API returns).
   */
  sampleSuccessResponse: Record<string, unknown>;
  examples: {
    curl: string;
    javascriptFetchListing: string;
    javascriptFetchApply: string;
  };
}

export function buildPublicJobsIntegrationDoc(tenantApiBaseUrl: string, tenantSlug: string): PublicJobsIntegrationEnvelope {
  const base = tenantApiBaseUrl.replace(/\/$/, '');
  const listingsUrl = `${base}/api/public/jobs/v1/listings`;
  const applyUrl = `${base}/api/public/jobs/v1/applications`;
  const docsUrl = `${base}/api/public/jobs/v1`;

  const sampleJobId = 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee';
  const sampleJobPayload = {
    id: sampleJobId,
    title: 'Example — Senior Backend Engineer',
    description:
      'Short public listing description. Full HTML/markdown styling depends on what you saved when publishing the role.',
    department: 'Engineering',
    location: 'Berlin · Hybrid',
    type: 'FULL_TIME',
    salaryMin: '80000',
    salaryMax: '110000',
    salaryRange: null as string | null,
    postedDate: '2026-05-01T08:00:00.000Z',
    deadline: '2026-06-30T23:59:59.999Z',
    requirements: '5+ years backend experience.',
    benefits: 'Health insurance, equity, learning budget.',
    experienceLevel: 'SENIOR',
    isRemote: false,
    status: 'PUBLISHED',
  };

  const sampleApplicationId = 'bbbbbbbb-bbbb-4ccc-dddd-ffffffffffff';

  /** Abbreviated `data` for catalog sample — live GET /v1 includes full endpoint definitions + embedded samples. */
  const docEnvelopeSample: Record<string, unknown> = {
    version: '1',
    title: 'WorkSyncPro public job board API',
    securityRecommendations: [
      'Prefer calling these endpoints from your own backend (Next.js route handler, PHP, etc.) so the apply secret never ships to browsers.',
      'If you must call POST from the browser, treat the apply secret like a password — anyone with it can submit applications until you rotate it.',
      'Rotate the apply secret from WorkSyncPro → Jobs → Website integration if it may have leaked.',
      'Only published, active jobs accept applications; unknown job IDs return 404.',
    ],
    authentication: {
      listJobsGet: 'No login. Rate limited per IP and workspace. Send X-Tenant-Slug on every request.',
      applyJobsPost:
        'Requires the integration secret you generate in WorkSyncPro: Authorization: Bearer <secret> or header X-Job-Board-Apply-Secret.',
    },
    requiredHeaders: [
      { name: 'X-Tenant-Slug', description: `Workspace slug (example: ${tenantSlug}). Required for tenant routing.` },
      {
        name: 'Content-Type',
        description:
          'POST /applications: use application/json for text-only fields, or multipart/form-data to attach resumeFile (PDF/Word, max 10 MB) alongside the same text fields.',
      },
    ],
    rateLimits: [
      { scope: 'GET /v1, /v1/listings, /v1/listings/:id', limit: '120 requests / minute / IP / workspace', note: 'Returns 429 with Retry-After when exceeded.' },
      { scope: 'POST /v1/applications', limit: '30 requests / hour / IP / workspace', note: 'Stricter to reduce spam and credential stuffing.' },
    ],
    endpoints: [
      '(array of endpoint definitions — schemas, snippet tabs, HTTP status codes, sampleSuccessResponse; call GET …/v1 for the full payload)',
    ],
  };

  return {
    version: '1',
    title: 'WorkSyncPro public job board API',
    securityRecommendations: [
      'Prefer calling these endpoints from your own backend (Next.js route handler, PHP, etc.) so the apply secret never ships to browsers.',
      'If you must call POST from the browser, treat the apply secret like a password — anyone with it can submit applications until you rotate it.',
      'Rotate the apply secret from WorkSyncPro → Jobs → Website integration if it may have leaked.',
      'Only published, active jobs accept applications; unknown job IDs return 404.',
    ],
    authentication: {
      listJobsGet: 'No login. Rate limited per IP and workspace. Send X-Tenant-Slug on every request.',
      applyJobsPost:
        'Requires the integration secret you generate in WorkSyncPro: Authorization: Bearer <secret> or header X-Job-Board-Apply-Secret.',
    },
    requiredHeaders: [
      { name: 'X-Tenant-Slug', description: `Workspace slug (example: ${tenantSlug}). Required for tenant routing.` },
      {
        name: 'Content-Type',
        description:
          'POST /applications: use application/json for text-only fields, or multipart/form-data to attach resumeFile (PDF/Word, max 10 MB) alongside the same text fields.',
      },
    ],
    rateLimits: [
      { scope: 'GET /v1, /v1/listings, /v1/listings/:id', limit: '120 requests / minute / IP / workspace', note: 'Returns 429 with Retry-After when exceeded.' },
      { scope: 'POST /v1/applications', limit: '30 requests / hour / IP / workspace', note: 'Stricter to reduce spam and credential stuffing.' },
    ],
    endpoints: [
      {
        id: 'integrationCatalog',
        method: 'GET',
        path: '/api/public/jobs/v1',
        summary: 'Returns this documentation JSON (cache-friendly).',
        authentication: 'None beyond rate limit + tenant header.',
        queryOrBodySchema: {},
        successResponseShape: {
          '(root) success': 'boolean — always true for HTTP 200',
          '(root) message': 'string human-readable caption',
          'data': '`PublicJobsIntegrationEnvelope` — schemas, snippets, endpoint list (this document)',
        },
        successStatusCode: 200,
        sampleSuccessResponse: {
          success: true,
          message: 'Integration reference',
          data: docEnvelopeSample,
        },
        examples: {
          curl: `curl -sS -H "X-Tenant-Slug: ${tenantSlug}" "${docsUrl}"`,
          javascriptFetchListing: `fetch("${docsUrl}", { headers: { "X-Tenant-Slug": "${tenantSlug}" } }).then(r => r.json())`,
          javascriptFetchApply: '// N/A for docs endpoint',
        },
      },
      {
        id: 'listOpenJobs',
        method: 'GET',
        path: '/api/public/jobs/v1/listings',
        summary: 'Published, active vacancies for your careers page.',
        authentication: 'None beyond rate limit + tenant header.',
        queryOrBodySchema: {},
        successResponseShape: {
          'data.items': 'Ordered array — each element matches GET /listings/:id `data` shape (public fields only)',
        },
        successStatusCode: 200,
        sampleSuccessResponse: {
          success: true,
          message: '1 open role(s)',
          data: {
            items: [sampleJobPayload],
          },
        },
        examples: {
          curl: `curl -sS -H "X-Tenant-Slug: ${tenantSlug}" "${listingsUrl}"`,
          javascriptFetchListing: `fetch("${listingsUrl}", { headers: { "X-Tenant-Slug": "${tenantSlug}" } }).then(r => r.json())`,
          javascriptFetchApply: '// POST example below applies to submissions',
        },
      },
      {
        id: 'getJobDetail',
        method: 'GET',
        path: '/api/public/jobs/v1/listings/{jobId}',
        summary: 'Single published job detail (omit applications pipeline data).',
        authentication: 'None beyond rate limit + tenant header.',
        queryOrBodySchema: { jobId: 'uuid' },
        successResponseShape: {
          '(root) message': `e.g. "Job"`,
          'data': 'Single public job object',
          'data.id': 'uuid',
          'data.title': 'string',
          'data.description': 'string',
          'data.department': 'string',
          'data.location': 'string | null',
          'data.type': 'enum string — e.g. FULL_TIME',
          'data.salaryMin / salaryMax': 'decimal serialized as string, or null',
          'data.salaryRange': 'optional display string',
          'data.postedDate / deadline': 'ISO8601 string or null',
          'data.requirements / benefits': 'nullable text',
          'data.experienceLevel': 'nullable string',
          'data.isRemote': 'boolean',
          'data.status': 'PUBLISHED when returned',
        },
        successStatusCode: 200,
        sampleSuccessResponse: {
          success: true,
          message: 'Job',
          data: sampleJobPayload,
        },
        examples: {
          curl: `curl -sS -H "X-Tenant-Slug: ${tenantSlug}" "${listingsUrl}/<JOB_ID>"`,
          javascriptFetchListing: `fetch(\`${listingsUrl}/\${jobId}\`, { headers: { "X-Tenant-Slug": "${tenantSlug}" } }).then(r => r.json())`,
          javascriptFetchApply: '',
        },
      },
      {
        id: 'submitApplication',
        method: 'POST',
        path: '/api/public/jobs/v1/applications',
        summary: 'Create a candidate application for one open role.',
        authentication: 'Integration apply secret (Bearer or X-Job-Board-Apply-Secret) + same rate limits.',
        queryOrBodySchema: {
          jobId: 'uuid — must be published & active',
          candidateName: 'string 1–200 chars',
          candidateEmail: 'valid email',
          candidatePhone: 'optional string ≤ 40',
          resume: 'optional text ≤ 500k chars (JSON body or multipart field)',
          resumeFile: 'optional binary — field name resumeFile; PDF or Word only; max 10 MB (multipart only)',
          coverLetter: 'optional string ≤ 50k chars',
          experience: 'optional string ≤ 20k chars',
        },
        successResponseShape: {
          '(root) message': 'string — typically "Application received"',
          'data.id': 'new application UUID',
          'data.jobId': 'uuid',
          'data.candidateName / candidateEmail': 'echo of submitted applicant',
          'data.status': 'ApplicationStatus enum string (e.g. APPLIED)',
          'data.appliedDate': 'ISO8601 timestamp when persisted',
          'data.resumeUrl': 'present when a resumeFile was stored (tenant-relative URL to the file)',
        },
        successStatusCode: 201,
        sampleSuccessResponse: {
          success: true,
          message: 'Application received',
          data: {
            id: sampleApplicationId,
            jobId: sampleJobId,
            candidateName: 'Jane Doe',
            candidateEmail: 'jane@example.com',
            status: 'APPLIED',
            appliedDate: '2026-05-14T22:05:39.342Z',
            resumeUrl: '/api/uploads/tenants/example/resumes/1700000000000-abc123.pdf',
          },
        },
        examples: {
          curl:
            `curl -sS -X POST "${applyUrl}" \\\n` +
            `  -H "X-Tenant-Slug: ${tenantSlug}" \\\n` +
            `  -H "Authorization: Bearer YOUR_APPLY_SECRET" \\\n` +
            `  -H "Content-Type: application/json" \\\n` +
            `  -d '{"jobId":"<JOB_UUID>","candidateName":"Jane Doe","candidateEmail":"jane@example.com","coverLetter":"..."}'`,
          javascriptFetchListing: '',
          javascriptFetchApply:
            `const fd = new FormData();\n` +
            `fd.append("jobId", jobIdUuid);\n` +
            `fd.append("candidateName", candidateName);\n` +
            `fd.append("candidateEmail", candidateEmail);\n` +
            `// fd.append("resume", optionalPlainText);\n` +
            `fd.append("resumeFile", resumeFileFromInput); // File from <input type="file">\n` +
            `await fetch("${applyUrl}", {\n` +
            `  method: "POST",\n` +
            `  headers: {\n` +
            `    "X-Tenant-Slug": "${tenantSlug}",\n` +
            `    "Authorization": "Bearer YOUR_APPLY_SECRET",\n` +
            `  },\n` +
            `  body: fd,\n` +
            `});`,
        },
      },
    ],
  };
}
