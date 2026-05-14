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
      { name: 'Content-Type', description: 'application/json for POST /applications.' },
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
        successResponseShape: { data: 'This object (PublicJobsIntegrationEnvelope).' },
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
          success: 'boolean',
          'data.items': 'Public job objects (see single job)',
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
          success: 'boolean',
          data: `{ id, title, description, department, location?, type, salaryMin?, salaryMax?, salaryRange?, postedDate?, deadline?, requirements?, benefits?, experienceLevel?, isRemote, status }`,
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
          resume: 'optional text (e.g. base64 PDF) ≤ 500k chars — prefer hosting file & sending URL-length limited excerpt',
          coverLetter: 'optional string ≤ 50k chars',
          experience: 'optional string ≤ 20k chars',
        },
        successResponseShape: {
          success: 'boolean',
          data: `{ id, jobId, candidateName, candidateEmail, status }`,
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
            `await fetch("${applyUrl}", {\n` +
            `  method: "POST",\n` +
            `  headers: {\n` +
            `    "Content-Type": "application/json",\n` +
            `    "X-Tenant-Slug": "${tenantSlug}",\n` +
            `    "Authorization": "Bearer YOUR_APPLY_SECRET",\n` +
            `  },\n` +
            `  body: JSON.stringify({\n` +
            `    jobId: jobIdUuid,\n` +
            `    candidateName,\n` +
            `    candidateEmail,\n` +
            `    coverLetter,\n` +
            `  }),\n` +
            `});`,
        },
      },
    ],
  };
}
