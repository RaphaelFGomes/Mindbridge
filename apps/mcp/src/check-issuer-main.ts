#!/usr/bin/env node
import { checkIssuer, formatChecks } from './check-issuer.js';

// pnpm --filter @mindbridge/mcp check:issuer <issuer URL, exactly as the provider states it>
const issuer = process.argv[2];
if (issuer === undefined) {
  console.error('Usage: check:issuer <issuer URL, exactly as the provider states it>');
  process.exit(2);
}
try {
  const checks = await checkIssuer(issuer);
  process.stdout.write(formatChecks(checks));
  process.exitCode = checks.every((check) => check.ok) ? 0 : 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
