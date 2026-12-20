/**
 * VineHub Firestore Security Rules Verification Spec
 * Documents expected ALLOW / DENY outcomes for the Dirty Dozen attack payloads.
 * Run with @firebase/rules-unit-testing against the Firestore emulator when available.
 */
export interface RuleTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: {uid: string; email_verified: boolean} | null;
  expected: 'ALLOW' | 'DENY';
  payload?: Record<string, unknown>;
}

export const SECURITY_TEST_CASES: RuleTestCase[] = [
  {
    name: 'Public can list community videos',
    operation: 'list',
    path: 'videos',
    auth: null,
    expected: 'ALLOW',
  },
  {
    name: 'Dirty 1: Identity spoofing on video create',
    operation: 'create',
    path: 'videos/cv_spoof_1',
    auth: {uid: 'attacker', email_verified: true},
    payload: {ownerId: 'victim', likesCount: 0},
    expected: 'DENY',
  },
  {
    name: 'Dirty 2: Shadow field injection on video create',
    operation: 'create',
    path: 'videos/cv_shadow_1',
    auth: {uid: 'attacker', email_verified: true},
    payload: {ownerId: 'attacker', isVerified: true, likesCount: 0},
    expected: 'DENY',
  },
  {
    name: 'Dirty 3: Unverified email cannot post video',
    operation: 'create',
    path: 'videos/cv_unverified',
    auth: {uid: 'user1', email_verified: false},
    expected: 'DENY',
  },
  {
    name: 'Dirty 4: Cross-user saved queue list denied',
    operation: 'list',
    path: 'users/victim/saved',
    auth: {uid: 'attacker', email_verified: true},
    expected: 'DENY',
  },
  {
    name: 'Dirty 5: Cross-user profile read denied',
    operation: 'get',
    path: 'users/victim',
    auth: {uid: 'attacker', email_verified: true},
    expected: 'DENY',
  },
  {
    name: 'Dirty 6: Direct likesCount poisoning denied',
    operation: 'update',
    path: 'videos/cv_valid',
    auth: {uid: 'attacker', email_verified: true},
    payload: {likesCount: 999999},
    expected: 'DENY',
  },
  {
    name: 'Dirty 7: ID poisoning denied',
    operation: 'create',
    path: `videos/${'a'.repeat(160)}`,
    auth: {uid: 'attacker', email_verified: true},
    expected: 'DENY',
  },
  {
    name: 'Dirty 8: Comment impersonation denied',
    operation: 'create',
    path: 'videos/cv_valid/comments/c_1',
    auth: {uid: 'attacker', email_verified: true},
    payload: {userId: 'victim', text: 'spoof'},
    expected: 'DENY',
  },
  {
    name: 'Dirty 9: Non-owner video delete denied',
    operation: 'delete',
    path: 'videos/cv_victim',
    auth: {uid: 'attacker', email_verified: true},
    expected: 'DENY',
  },
  {
    name: 'Dirty 10: Forged timestamp on create denied',
    operation: 'create',
    path: 'videos/cv_time',
    auth: {uid: 'user1', email_verified: true},
    payload: {ownerId: 'user1', createdAt: '2020-01-01T00:00:00Z'},
    expected: 'DENY',
  },
  {
    name: 'Dirty 11: Oversized comment text denied',
    operation: 'create',
    path: 'catalogComments/yt_123/comments/c_big',
    auth: {uid: 'user1', email_verified: true},
    payload: {userId: 'user1', text: 'x'.repeat(1000)},
    expected: 'DENY',
  },
  {
    name: 'Dirty 12: Immutable ownerId update denied',
    operation: 'update',
    path: 'videos/cv_valid',
    auth: {uid: 'owner1', email_verified: true},
    payload: {ownerId: 'other_owner'},
    expected: 'DENY',
  },
];
