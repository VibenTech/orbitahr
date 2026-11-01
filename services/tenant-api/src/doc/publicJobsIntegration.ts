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

  const sampleJobId = 'cmh7x4k2a00003c6s2f8p4abc';
  const sampleJobPayload = {
    id: sampleJobId,
    title: 'Example — Senior Backend Engineer',
    description:
      'Short public listing description maintained in the tenant job workflow.',
    department: 'Engineering',
    location: 'Berlin · Hybrid',
    type: 'FULL_TIME',
    salaryRange: '80,000 – 110,000',
    postedAt: '2026-05-01T08:00:00.000Z',
    requirements: 'TypeScript, PostgreSQL',
    isRemote: false,
  };

  const sampleApplicationId = 'cmh7x9p4b00013c6s7n2k5def';

  /** Abbreviated `data` for catalog sample — live GET /v1 includes full endpoint definitions + embedded samples. */
  const docEnvelopeSample: Record<string, unknown> = {
    version: '1',
    title: 'OrbitaHR public job board API',
    securityRecommendations: [
      'Prefer calling these endpoints from your own backend (Next.js route handler, PHP, etc.) so the apply secret never ships to browsers.',
      'If you must call POST from the browser, treat the apply secret like a password — anyone with it can submit applications until you rotate it.',
      'Rotate the apply secret from OrbitaHR → Jobs → Website integration if it may have leaked.',
      'Only open, non-deleted jobs without an expired deadline in the tenant default workspace are listed; unknown job IDs return 404.',
    ],
    authentication: {
      listJobsGet: 'No login. Rate limited per IP and workspace. Send X-Tenant-Slug on every request.',
      applyJobsPost:
        'Requires the integration secret you generate in OrbitaHR: Authorization: Bearer <secret> or header X-Job-Board-Apply-Secret.',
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
    title: 'OrbitaHR public job board API',
    securityRecommendations: [
      'Prefer calling these endpoints from your own backend (Next.js route handler, PHP, etc.) so the apply secret never ships to browsers.',
      'If you must call POST from the browser, treat the apply secret like a password — anyone with it can submit applications until you rotate it.',
      'Rotate the apply secret from OrbitaHR → Jobs → Website integration if it may have leaked.',
      'Only open, non-deleted jobs without an expired deadline in the tenant default workspace are listed; unknown job IDs return 404.',
    ],
    authentication: {
      listJobsGet: 'No login. Rate limited per IP and workspace. Send X-Tenant-Slug on every request.',
      applyJobsPost:
        'Requires the integration secret you generate in OrbitaHR: Authorization: Bearer <secret> or header X-Job-Board-Apply-Secret.',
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
        summary: 'Open, active vacancies from the tenant default workspace for your careers page.',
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
        summary: 'Single open job detail in the tenant default workspace (omit applications pipeline data).',
        authentication: 'None beyond rate limit + tenant header.',
        queryOrBodySchema: { jobId: 'string job id (current records use CUID identifiers)' },
        successResponseShape: {
          '(root) message': `e.g. "Job"`,
          'data': 'Single public job object',
          'data.id': 'string job id (current records use CUID identifiers)',
          'data.title': 'string',
          'data.description': 'string',
          'data.department': 'string',
          'data.location': 'string (empty when not set)',
          'data.type': 'enum string — e.g. FULL_TIME',
          'data.salaryRange': 'optional display string',
          'data.postedAt': 'ISO8601 timestamp',
          'data.requirements': 'optional comma-separated skills text',
          'data.isRemote': 'boolean',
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
          jobId: 'string job id — must be open in the tenant default workspace',
          candidateName: 'string 1–200 chars',
          candidateEmail: 'valid email',
          candidatePhone: 'optional string ≤ 40',
          resume: 'optional plain text ≤ 10k chars',
          resumeFile: 'optional binary — field name resumeFile; PDF or Word only; max 10 MB (multipart only)',
          coverLetter: 'optional string ≤ 10k chars',
        },
        successResponseShape: {
          '(root) message': 'string — typically "Application received"',
          'data.id': 'new application id (CUID)',
          'data.jobId': 'string job id',
          'data.candidateName / candidateEmail': 'echo of submitted applicant',
          'data.status': 'ApplicationStage enum string (e.g. APPLIED)',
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
            `  -d '{"jobId":"<JOB_ID>","candidateName":"Jane Doe","candidateEmail":"jane@example.com","coverLetter":"..."}'`,
          javascriptFetchListing: '',
          javascriptFetchApply:
            `const fd = new FormData();\n` +
            `fd.append("jobId", jobId);\n` +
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
