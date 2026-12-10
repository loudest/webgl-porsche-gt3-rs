import { defineConfig } from 'vite';

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "media-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'"
].join('; ');

const PRODUCTION_HTTP_CSP = `${PRODUCTION_CSP}; frame-ancestors 'none'`;

const DEV_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' ws://127.0.0.1:5173 http://127.0.0.1:5173",
  "manifest-src 'self'",
  "media-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join('; ');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

function stripImportMapPlugin() {
  return {
    name: 'strip-fallback-importmap',
    transformIndexHtml(html) {
      return html.replace(
        /\s*<!--[^>]*importmap[^>]*-->\s*<script type="importmap">[\s\S]*?<\/script>/i,
        ''
      );
    }
  };
}

function productionCspMetaPlugin() {
  return {
    name: 'inject-production-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      const metaTag = `    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n${metaTag}`);
    }
  };
}

export default defineConfig({
  base: '/webgl-porsche-gt3-rs/',
  plugins: [stripImportMapPlugin(), productionCspMetaPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    fs: {
      strict: true
    },
    headers: {
      ...SECURITY_HEADERS,
      'Content-Security-Policy': DEV_CSP
    }
  },
  preview: {
    host: '127.0.0.1',
    headers: {
      ...SECURITY_HEADERS,
      'Content-Security-Policy': PRODUCTION_HTTP_CSP
    }
  }
});
