const test = require('node:test');
const assert = require('node:assert/strict');
const { getUserTripRole } = require('../middleware/tripPermissions');
const app = require('../server');

test('Express app mounts cleanly without database auto-start on require', () => {
  assert.equal(typeof app, 'function');
});

test('getUserTripRole resolves owner, collaborator roles, and non-members', () => {
  const trip = {
    owner: 'user-owner',
    collaborators: [
      { user: 'user-owner', role: 'owner' },
      { user: { _id: 'user-editor' }, role: 'editor' },
      { user: 'user-contrib', role: 'contributor' },
      { user: 'user-viewer', role: 'viewer' },
    ],
  };

  assert.equal(getUserTripRole(trip, 'user-owner'), 'owner');
  assert.equal(getUserTripRole(trip, 'user-editor'), 'editor');
  assert.equal(getUserTripRole(trip, 'user-contrib'), 'contributor');
  assert.equal(getUserTripRole(trip, 'user-viewer'), 'viewer');
  assert.equal(getUserTripRole(trip, 'stranger'), null);
});
