/**
 * HTTPS in front of the web app, for the webkit project: WebKit on Linux keeps a
 * Secure cookie only over https, even on 127.0.0.1 (libsoup decides by the scheme
 * alone), and the session cookie is Secure in production builds. Chromium and
 * Firefox accept it over http on loopback, so only WebKit goes through here.
 *
 * Started by playwright.config.ts (`node support/https-proxy.ts`, Node strips the
 * types); the certificate is self-signed and made at startup with openssl.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const upstream = new URL(process.env.E2E_HTTPS_UPSTREAM ?? 'http://127.0.0.1:3011');
const port = Number(process.env.E2E_HTTPS_PORT ?? 3443);
const origin = `https://127.0.0.1:${String(port)}`;

const dir = mkdtempSync(join(tmpdir(), 'mindbridge-e2e-tls-'));
const key = join(dir, 'key.pem');
const cert = join(dir, 'cert.pem');
const subject = ['-subj', '/CN=127.0.0.1', '-days', '2'];
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', ...subject, '-keyout', key, '-out', cert],
  { stdio: 'ignore' },
);

/**
 * Next.js builds absolute redirects from its own address (http://127.0.0.1:3011):
 * point them back at this proxy, as nginx's proxy_redirect does.
 */
function publicLocation(location: string): string {
  const url = new URL(location, origin);
  if (url.hostname !== upstream.hostname || url.port !== upstream.port) return location;
  return `${origin}${url.pathname}${url.search}${url.hash}`;
}

createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (incoming, outgoing) => {
  const forwarded = request(
    {
      host: upstream.hostname,
      port: upstream.port,
      method: incoming.method,
      path: incoming.url,
      headers: {
        ...incoming.headers,
        // What Next.js checks a server action's Origin against, and builds URLs from.
        'x-forwarded-host': incoming.headers.host ?? '',
        'x-forwarded-port': String(port),
        'x-forwarded-proto': 'https',
      },
    },
    (response) => {
      const { location } = response.headers;
      outgoing.writeHead(response.statusCode ?? 502, {
        ...response.headers,
        ...(location !== undefined && { location: publicLocation(location) }),
      });
      response.pipe(outgoing);
    },
  );
  // The web app isn't up yet: Playwright keeps polling until it is.
  forwarded.on('error', () => {
    if (!outgoing.headersSent) outgoing.writeHead(502);
    outgoing.end();
  });
  incoming.pipe(forwarded);
}).listen(port, '127.0.0.1');
