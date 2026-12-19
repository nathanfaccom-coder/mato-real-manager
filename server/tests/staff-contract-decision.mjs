import assert from 'node:assert/strict';

// Requires the Auth and Firestore emulators and the gated server test handler.
export async function verifyStaffContractDecision({db, auth, handle}) {
  const createUser = async (uid, email, type, entityId, collection) => {
    await auth.createUser({uid, email, emailVerified: true});
    await db.doc(`authAccounts/${uid}`).set({active: true, type, entityId, revision: 1});
    await db.doc(`accountEntityOwners/${collection}_${entityId}`).set({uid, type, entityId});
    const response = await fetch(
      'http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',
      {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({token: await auth.createCustomToken(uid), returnSecureToken: true})},
    );
    assert.equal(response.status, 200);
    const {idToken} = await response.json();
    assert.ok(idToken);
    return idToken;
  };
  const teamToken = await createUser('decision-team-uid', 'decision-team@example.test', 'TEAM', 'decision-team', 'teams');
  const staffToken = await createUser('decision-staff-uid', 'decision-staff@example.test', 'COACH', 'decision-staff', 'users');
  const outsiderToken = await createUser('decision-outsider-uid', 'decision-outsider@example.test', 'TEAM', 'decision-outsider', 'teams');
  await db.doc('teams/decision-team').set({name: 'Clube A', status: 'ACTIVE', balance: 20000});
  await db.doc('teams/decision-outsider').set({name: 'Clube B', status: 'ACTIVE'});
  await db.doc('users/decision-staff').set({
    name: 'Treinador', status: 'ACTIVE', type: 'COACH', teamId: 'decision-team',
    salary: 2500, contract: 3, clause: 6000, balance: 100,
  });
  const call = (token, route, body) => handle(new Request(`https://example.test/${route}`, {
    method: 'POST', headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  }));
  const submit = async (kind, requestedSalary, requestId) => {
    const response = await call(staffToken, 'staff-contract-request', {kind, requestedSalary, requestId});
    assert.equal(response.status, 200, await response.clone().text());
    return (await response.json()).offerId;
  };

  // A public proposal can claim serverCreated, but a director cannot execute it
  // without a matching private creation receipt.
  await db.doc('offers/forged-decision').set({
    serverCreated: true, type: 'COACH_RAISE', recipientId: 'decision-team',
    senderId: 'decision-staff', sourceUid: 'decision-staff-uid',
    sourceRequestId: 'fake', requestedSalary: 900000, currentSalary: 2500, status: 'PENDING',
  });
  assert.equal((await call(teamToken, 'staff-contract-decision', {
    requestId: 'forged', offerId: 'forged-decision', accept: true,
  })).status, 409);
  assert.equal((await db.doc('users/decision-staff').get()).data().salary, 2500);

  const offerId = await submit('RAISE', 3000.01, 'raise-original');
  const decision = {requestId: 'raise-decision', offerId, accept: true};
  assert.equal((await call(staffToken, 'staff-contract-decision', decision)).status, 409);
  assert.equal((await call(outsiderToken, 'staff-contract-decision', decision)).status, 409);
  assert.equal((await call(teamToken, 'staff-contract-decision', {...decision, teamId: 'decision-team'})).status, 409);

  await db.doc(`offers/${offerId}`).update({requestedSalary: 500000});
  assert.equal((await call(teamToken, 'staff-contract-decision', decision)).status, 409);
  await db.doc(`offers/${offerId}`).update({requestedSalary: 3000.01});

  await db.doc('users/decision-staff').update({salary: 2500.02});
  assert.equal((await call(teamToken, 'staff-contract-decision', decision)).status, 409);
  await db.doc('users/decision-staff').update({salary: 2500});

  await db.doc('matchParticipantLocks/team_decision-team').set({runId: 'playing'});
  assert.equal((await call(teamToken, 'staff-contract-decision', decision)).status, 409);
  await db.doc('matchParticipantLocks/team_decision-team').delete();

  // Two simultaneous requests must not change salary or receipt twice.
  const parallel = await Promise.all([
    call(teamToken, 'staff-contract-decision', decision),
    call(teamToken, 'staff-contract-decision', decision),
  ]);
  for (const response of parallel) assert.equal(response.status, 200, await response.clone().text());
  const answers = await Promise.all(parallel.map(response => response.json()));
  assert.deepEqual(answers.map(a => a.duplicate).sort(), [false, true]);
  assert.equal((await db.doc('users/decision-staff').get()).data().salary, 3000.01);
  assert.equal((await db.doc(`offers/${offerId}`).get()).data().status, 'ACCEPTED');
  assert.equal((await call(teamToken, 'staff-contract-decision', {
    ...decision, accept: false,
  })).status, 409);

  // The receipt is tied to the verified TEAM binding revision.
  await db.doc('authAccounts/decision-team-uid').update({revision: 2});
  assert.equal((await call(teamToken, 'staff-contract-decision', decision)).status, 409);
  await db.doc('authAccounts/decision-team-uid').update({revision: 1});
  const again = await call(teamToken, 'staff-contract-decision', decision);
  assert.equal(again.status, 200);
  assert.equal((await again.json()).duplicate, true);

  const declined = await submit('RAISE', 4000.01, 'declined-proposal');
  const rejectResponse = await call(teamToken, 'staff-contract-decision', {
    requestId: 'declined-once', offerId: declined, accept: false,
  });
  assert.equal(rejectResponse.status, 200);
  assert.equal((await db.doc('users/decision-staff').get()).data().salary, 3000.01);
  assert.equal((await db.doc(`offers/${declined}`).get()).data().status, 'REJECTED');

  const resign = await submit('RESIGN_REQ', null, 'resign-proposal');
  const resignInput = {requestId: 'resign-once', offerId: resign, accept: true};
  const resigned = await call(teamToken, 'staff-contract-decision', resignInput);
  assert.equal(resigned.status, 200, await resigned.clone().text());
  assert.deepEqual(await resigned.json(), {offerId: resign, accepted: true, kind: 'RESIGN_REQ', duplicate: false});
  const departed = (await db.doc('users/decision-staff').get()).data();
  assert.equal(departed.teamId, 'FREE');
  assert.equal(departed.salary, 2500);
  assert.equal(departed.contract, 0);
  assert.equal(departed.balance, 100);
  assert.equal((await db.doc('teams/decision-team').get()).data().balance, 20000);
  const replay = await call(teamToken, 'staff-contract-decision', resignInput);
  assert.equal(replay.status, 200);
  assert.equal((await replay.json()).duplicate, true);
  console.log('PASS: verified director receipt, forged-offer denial, team authorization, stale salary, lock, concurrent raise, rejection, account revision and free resignation.');
}
