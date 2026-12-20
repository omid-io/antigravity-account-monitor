import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPlanName, parseQuotaResponses } from '../src/sidecar/quota-poller.js';

test('extractPlanName prefers userTier over legacy planStatus.planInfo', () => {
  assert.equal(
    extractPlanName({
      planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_PRO', planName: 'Pro' } },
      userTier: { id: 'free-tier', name: 'Antigravity Starter Quota' },
    }),
    'Free'
  );

  assert.equal(
    extractPlanName({
      planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_FREE', planName: 'Free' } },
      userTier: { id: 'g1-pro-tier', name: 'Google AI Pro' },
    }),
    'Pro'
  );

  assert.equal(
    extractPlanName({
      planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_PRO', planName: 'Pro' } },
      userTier: { id: 'g1-ultra-tier', name: 'Google AI Ultra' },
    }),
    'Ultra'
  );

  assert.equal(
    extractPlanName({
      planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_TEAMS', planName: '' } },
    }),
    'Teams'
  );
});

test('parseQuotaResponses detects free weekly-only account accurately', () => {
  const statusRes = {
    ok: true,
    status: 200,
    data: {
      userStatus: {
        email: 'omidzaferi@gmail.com',
        name: 'Omid Zaferi',
        planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_PRO', planName: 'Pro' } },
        userTier: { id: 'free-tier', name: 'Antigravity Starter Quota' },
      },
    },
  };
  const quotaRes = {
    ok: true,
    data: {
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [
              {
                bucketId: 'gemini-weekly',
                displayName: 'Weekly Limit Remaining',
                description: 'You have used some of your weekly limit, it will fully refresh in 6 days, 23 hours.',
                window: 'weekly',
                remainingFraction: 0.865992,
                resetTime: '2026-12-27T01:33:28Z',
              },
            ],
          },
        ],
      },
    },
  };

  const parsed = parseQuotaResponses(statusRes, quotaRes);
  assert.equal(parsed.plan, 'Free');
  assert.equal(parsed.tierId, 'free-tier');
  assert.equal(parsed.hasFiveHourLimit, false);
  assert.equal(parsed.fiveHourQuota, null);
  assert.equal(parsed.fiveHourResetTime, null);
  assert.equal(parsed.weeklyQuota, 0.865992);
  assert.equal(parsed.weeklyResetTime, '2026-12-27T01:33:28Z');
});

test('parseQuotaResponses detects paid dual-bucket account accurately', () => {
  const statusRes = {
    ok: true,
    status: 200,
    data: {
      userStatus: {
        email: 'pro@example.com',
        name: 'Pro User',
        planStatus: { planInfo: { teamsTier: 'TEAMS_TIER_PRO', planName: 'Pro' } },
        userTier: { id: 'g1-pro-tier', name: 'Google AI Pro' },
      },
    },
  };
  const quotaRes = {
    ok: true,
    data: {
      response: {
        groups: [
          {
            displayName: 'Gemini Models',
            buckets: [
              { bucketId: 'gemini-5h', window: '5h', remainingFraction: 0.42, resetTime: '2026-12-20T05:00:00Z' },
              { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.74, resetTime: '2026-12-26T19:56:15Z' },
            ],
          },
        ],
      },
    },
  };

  const parsed = parseQuotaResponses(statusRes, quotaRes);
  assert.equal(parsed.plan, 'Pro');
  assert.equal(parsed.hasFiveHourLimit, true);
  assert.equal(parsed.fiveHourQuota, 0.42);
  assert.equal(parsed.weeklyQuota, 0.74);
});
