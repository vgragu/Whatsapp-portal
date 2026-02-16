import { test, expect } from '@playwright/test';

test.describe('AppController (e2e)', () => {
  test('GET / should return "Hello World!"', async ({ request }) => {
    // Call the NestJS API
    const res = await request.get('/');
    expect(res.ok()).toBeTruthy();

    const body = await res.text();
    expect(body).toBe('Hello World!');
  });
});
