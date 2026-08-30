import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface TlsMaterial {
  key: Buffer;
  cert: Buffer;
}

/**
 * Ensure a self-signed TLS cert/key pair exists on the volume and return it, so
 * the app can serve HTTPS directly (a real cert would come from Caddy/ACME in a
 * full deploy — this is the self-signed dev/standalone path). Generated once via
 * openssl; regenerated only if the files are missing. Browsers will warn on the
 * self-signed cert until it is trusted, which is expected.
 */
export function ensureSelfSignedCert(stateDir: string): TlsMaterial | null {
  const dir = path.join(stateDir, 'tls');
  const keyFile = path.join(dir, 'key.pem');
  const certFile = path.join(dir, 'cert.pem');
  try {
    if (!existsSync(keyFile) || !existsSync(certFile)) {
      mkdirSync(dir, { recursive: true });
      execFileSync(
        'openssl',
        [
          'req',
          '-x509',
          '-newkey',
          'rsa:2048',
          '-nodes',
          '-keyout',
          keyFile,
          '-out',
          certFile,
          '-days',
          '825',
          '-subj',
          '/CN=localhost/O=DealLens',
          '-addext',
          'subjectAltName=DNS:localhost,IP:127.0.0.1',
        ],
        { stdio: 'ignore' },
      );
    }
    return { key: readFileSync(keyFile), cert: readFileSync(certFile) };
  } catch {
    // openssl missing or generation failed — caller falls back to HTTP.
    return null;
  }
}
