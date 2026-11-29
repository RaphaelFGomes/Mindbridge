import type { Options } from 'k6/options';
import { summarize } from '../lib/summary.ts';
import { stressThresholds, summaryTrendStats } from '../lib/thresholds.ts';

/**
 * Past capacity on purpose. Users with think time barely load the API (300 of
 * them made 255 requests/s at 2 ms p95), so this test sets the arrival rate
 * instead: journeys start back to back, up to 1,500 per second (about 2,000
 * requests/s). When the API can't keep up, latency rises and k6 drops
 * iterations; the thresholds check that it slows down without failing requests.
 */
export const options: Options = {
  scenarios: {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- @types/k6 declares scenarios as classes; k6 takes plain objects.
    stress: {
      executor: 'ramping-arrival-rate',
      startRate: 50,
      timeUnit: '1s',
      preAllocatedVUs: 100,
      maxVUs: 500,
      stages: [
        { duration: '2m', target: 300 },
        { duration: '2m', target: 700 },
        { duration: '2m', target: 1500 },
        { duration: '2m', target: 1500 },
        { duration: '1m', target: 0 },
      ],
    },
  },
  thresholds: stressThresholds,
  summaryTrendStats,
};

export { journey as default, seed as setup, cleanup as teardown } from '../lib/workload.ts';
export const handleSummary = summarize('stress');
