/**
 * Normal operation under load (load, soak). Calibrated on the first CI baseline
 * (2026-11-29, GitHub-hosted runner): zero failures in about 100,000 requests;
 * reads and writes at 2 to 3 ms p95, and a p99 of at most 48 ms (writes, under
 * load). p95 gets about 10 times headroom for shared-runner noise; p99 catches
 * tail regressions (contention, N+1 queries) without flaking on disk stalls.
 * On localhost a failed request is a bug, not noise, so failures must be zero.
 * performance.yml runs Postgres with synchronous_commit = off: a commit doesn't
 * wait on the runner's disk, whose stalls once pushed write p95 to 28 ms.
 */
export const steadyThresholds = {
  http_req_failed: ['rate==0'],
  checks: ['rate==1'],
  'http_req_duration{op:read}': ['p(95)<25', 'p(99)<250'],
  'http_req_duration{op:write}': ['p(95)<25', 'p(99)<250'],
};

/**
 * The 30-second smoke on every push: one user, about 20 writes. With so few
 * samples a percentile is the slowest request or two, so one disk stall on the
 * runner fails a tight budget (writes of 66 to 79 ms failed p95 < 25 ms on
 * 2026-11-30). The smoke asserts that everything works and that nothing is
 * badly slow; latency regressions are load and soak's job, where p95 comes
 * from thousands of requests.
 */
export const smokeThresholds = {
  http_req_failed: ['rate==0'],
  checks: ['rate==1'],
  'http_req_duration{op:read}': ['p(95)<250'],
  'http_req_duration{op:write}': ['p(95)<250'],
};

/**
 * Past capacity on purpose: journeys arrive faster than the API serves them
 * (up to 1,500/s). Calibrated on the first arrival-rate run (2026-11-30,
 * GitHub-hosted runner): 445,119 requests, zero failures, 820 requests/s on
 * average, 27% of the planned journeys dropped. Once saturated, k6 keeps at
 * most 500 journeys in flight (maxVUs), so latency is about 500 / capacity:
 * p95 470 ms, all of it waiting on the server. The budgets give a slower
 * runner about 2x and fail when capacity collapses or a request fails: the
 * API may slow down, never break.
 */
export const stressThresholds = {
  http_req_failed: ['rate==0'],
  checks: ['rate==1'],
  http_reqs: ['rate>500'],
  'http_req_duration{op:read}': ['p(95)<1000', 'p(99)<1500'],
  'http_req_duration{op:write}': ['p(95)<1000', 'p(99)<1500'],
};

/**
 * The MCP index with 2,000 memories under 20 users (PERF-06), on a GitHub-hosted
 * runner. The first run (2026-12-08) read every memory in full from the API, 100
 * at a time (20 pages, about 1.2 MB of contents per call): median 225 ms, p95
 * 426 ms, p99 517 ms. Since backlog item 7, memory_index reads /v1/memories/index
 * (two pages of summaries): median 58 ms, p95 97 ms, p99 124 ms, 44 ms at best,
 * and 2,578 calls without a failure. What is left is mostly the answer itself,
 * about 600 KB (the text index, then the same list structured). The budgets give
 * about 2x, like the stress ones: they fail when the index slows down or a call fails.
 */
export const mcpIndexThresholds = {
  http_req_failed: ['rate==0'],
  checks: ['rate==1'],
  'http_req_duration{op:mcp}': ['p(95)<200', 'p(99)<300'],
};

/** Statistics kept for every latency metric (the summary reads p95 and p99). */
export const summaryTrendStats = ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'];
