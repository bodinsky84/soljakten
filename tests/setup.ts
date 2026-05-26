// Globala test-defaults. Säkerställer att server/config.ts inte exit:ar i CI.
// Sätts INNAN något testmodulinit importeras (vitest setupFiles körs först).
process.env.NODE_ENV = 'test';
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-secret-minst-32-tecken-långt-för-att-zod-ska-vara-glad';
}
process.env.APP_URL = process.env.APP_URL || 'http://localhost:3000';
