import { test, expect } from '@playwright/test';

test.describe('App API', () => {
  test('GET / should return health check', async ({ request }) => {
    const res = await request.get('/');
    expect(res.ok()).toBeTruthy();
    const body = await res.text();
    console.log('Response:', body);
  });
});
