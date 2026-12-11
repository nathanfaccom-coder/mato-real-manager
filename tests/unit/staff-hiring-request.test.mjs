import test from 'node:test';
import assert from 'node:assert/strict';
import {requestStaffHiring} from '../../server/staff-hiring-request.js';
import {memoryDB} from '../helpers/memory-db.mjs';
const seed = (role = 'COACH') => ({
  'serverConfig/matchAutomation': {enabled: true, schemaVersion: 1},
  'authAccounts/teamUid': {active: true, type: 'TEAM', entityId: 'club', revision: 1},
  'accountEntityOwners/teams_club': {uid: 'teamUid', type: 'TEAM', entityId: 'club'},
  'authAccounts/staffUid': {active: true, type: role, entityId: 'staff', revision: 1},
  'accountEntityOwners/users_staff': {uid: 'staffUid', type: role, entityId: 'staff'},
  'teams/club': {name: 'Clube', status: 'ACTIVE', balance: 20000},
  'users/staff': {name: 'Profissional', type: role, status: 'ACTIVE', teamId: 'FREE', salary: 2500, balance: 99, contract: 0},
});
const input = {requestId: 'hire-1', staffId: 'staff', salary: 3000.01, contract: 2, clause: 10000};
const request = (db, patch = {}, uid = 'teamUid') => requestStaffHiring(db, uid, {...input, ...patch});
const denied = {code: 'STAFF_HIRING_REJECTED'};
test('all four roles receive one authenticated offer with private terms; no balances or employment change', async () => {
  for (const role of ['COACH', 'DOCTOR', 'SCOUT', 'ASSISTANT']) {
    const db = memoryDB(seed(role));
    const before = structuredClone([...db.values]);
    const results = await Promise.all([request(db), request(db)]);
    assert.deepEqual(results.map(r => r.duplicate), [false, true]);
    assert.equal(results[0].offerId, results[1].offerId);
    const offer = db.values.get('offers/' + results[0].offerId);
    assert.equal(offer.type, 'COACH_OFFER'); assert.equal(offer.staffType, role);
    assert.equal(offer.senderId, 'club'); assert.equal(offer.recipientId, 'staff');
    assert.equal(offer.salary, 3000.01); assert.equal(offer.contract, 2); assert.equal(offer.clause, 10000);
    const receipt = db.values.get('serverConfig/staffHiring_teamUid/operations/hire-1');
    assert.equal(receipt.staffBindingRevision, 1); assert.equal(receipt.result.offerId, results[0].offerId);
    for (const [key, value] of before) assert.deepEqual(db.values.get(key), value);
  }
});
test('rejects invalid amounts, extra fields and unsupported durations atomically', async () => {
  const db = memoryDB(seed()), before = structuredClone([...db.values]);
  for (const patch of [{salary: 0}, {salary: -1}, {salary: Infinity}, {salary: 1.001}, {salary: '3000'}, {clause: -1}, {clause: NaN}, {contract: 4}, {contract: '2'}, {teamId: 'other'}, {luvas: 100}, {staffId: '../staff'}])
    await assert.rejects(request(db, patch), denied);
  assert.deepEqual([...db.values], before);
});
test('rejects unauthorized, unavailable, already employed and unaffordable proposals', async () => {
  for (const [path, patch] of [
    ['serverConfig/matchAutomation', {enabled: false}], ['authAccounts/teamUid', {active: false}],
    ['accountEntityOwners/teams_club', {uid: 'other'}], ['teams/club', {status: 'PENDING'}],
    ['teams/club', {balance: 1}], ['teams/club', {balance: '20000'}],
    ['users/staff', {teamId: 'other'}], ['users/staff', {type: 'PLAYER'}],
    ['authAccounts/staffUid', {active: false}], ['accountEntityOwners/users_staff', {uid: 'other'}],
    ['matchParticipantLocks/team_club', {runId: 'live'}],
  ]) {
    const db = memoryDB(seed()); db.values.set(path, {...db.values.get(path), ...patch});
    const before = structuredClone([...db.values]); await assert.rejects(request(db), denied);
    assert.deepEqual([...db.values], before);
  }
  await assert.rejects(request(memoryDB(seed()), {}, 'staffUid'), denied);
});
test('receipt cannot be reused for new terms or a reissued director binding', async () => {
  const db = memoryDB(seed()); await request(db);
  await assert.rejects(request(db, {salary: 3001}), denied);
  db.values.get('authAccounts/teamUid').revision = 2;
  await assert.rejects(request(db), denied);
  assert.equal([...db.values.keys()].filter(k => k.startsWith('offers/')).length, 1);
});
