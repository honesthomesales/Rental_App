/**
 * @jest-environment node
 */
describe('packages/api anon client surface', () => {
  it('client module does not reference privileged server env names', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(
      path.join(__dirname, '..', 'client.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(source).not.toMatch(/fallbackServiceKey/);
    expect(source).not.toMatch(/fallbackAnonKey/);
    expect(source).not.toMatch(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./);
  });

  it('public index does not re-export server-client', () => {
    const fs = require('fs');
    const path = require('path');
    const source = fs.readFileSync(
      path.join(__dirname, '..', 'index.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/server-client/);
    expect(source).not.toMatch(/getSupabaseServiceRoleClient/);
  });
});
