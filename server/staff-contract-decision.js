import {validDocumentId} from '../src/matches/validate.js';

const roles = ['COACH', 'DOCTOR', 'SCOUT', 'ASSISTANT'];
const reject = () => Object.assign(Error('Proposta indisponível ou alterada. Consulte novamente.'), {
  code: 'STAFF_CONTRACT_DECISION_REJECTED',
});
const exactSalary = amount => {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && cents >= 0 && Math.abs(amount * 100 - cents) <= 0.00001
    ? cents : null;
};

// TEAM decisions are authorized against the private creation receipt, NOT the
// client-writable "serverCreated" flag or public offers payload.
export async function decideStaffContract(db, uid, input, {now = Date.now()} = {}) {
  if (!validDocumentId(uid) || !input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['requestId', 'offerId', 'accept'].includes(k)) ||
      !validDocumentId(input.requestId) || !validDocumentId(input.offerId) ||
      typeof input.accept !== 'boolean') throw reject();

  return db.runTransaction(async tx => {
    const ref = (collection, id) => db.collection(collection).doc(id);
    const read = async document => {
      const snap = await tx.get(document);
      return snap.exists ? snap.data() : null;
    };
    const gate = await read(ref('serverConfig', 'matchAutomation'));
    if (gate?.enabled !== true || gate.schemaVersion !== 1) throw reject();

    const account = await read(ref('authAccounts', uid));
    if (account?.active !== true || account.type !== 'TEAM' ||
        !validDocumentId(account.entityId) || !Number.isSafeInteger(account.revision) ||
        account.revision < 1) throw reject();
    const teamId = account.entityId;
    const owner = await read(ref('accountEntityOwners', `teams_${teamId}`));
    if (owner?.uid !== uid || owner.type !== 'TEAM' || owner.entityId !== teamId) throw reject();
    const team = await read(ref('teams', teamId));
    if (team?.status !== 'ACTIVE') throw reject();

    // Replaying a successful decision must not require an offer that is still
    // pending or a staff member who is still employed after a resignation.
    const decisionRef = ref(`serverConfig/staffContractDecision_${uid}/operations`, input.requestId);
    const prior = await read(decisionRef);
    if (prior) {
      if (prior.teamId !== teamId || prior.bindingRevision !== account.revision ||
          prior.offerId !== input.offerId || prior.accept !== input.accept) throw reject();
      return {...prior.result, duplicate: true};
    }

    const offerRef = ref('offers', input.offerId);
    const offer = await read(offerRef);
    if (!offer || offer.status !== 'PENDING' || offer.serverCreated !== true ||
        !['COACH_RAISE', 'COACH_RESIGN'].includes(offer.type) ||
        offer.recipientId !== teamId || !validDocumentId(offer.senderId) ||
        !validDocumentId(offer.sourceUid) || !validDocumentId(offer.sourceRequestId)) throw reject();

    const source = await read(ref(
      `serverConfig/staffContractRequest_${offer.sourceUid}/operations`, offer.sourceRequestId,
    ));
    const kind = offer.type === 'COACH_RAISE' ? 'RAISE' : 'RESIGN_REQ';
    if (!source || source.result?.offerId !== input.offerId ||
        source.staffId !== offer.senderId || source.teamId !== teamId ||
        source.kind !== kind || !roles.includes(source.role) ||
        !Number.isSafeInteger(source.bindingRevision) || source.bindingRevision < 1) throw reject();
    // Corrupted or publicly modified monetary terms must never be executed.
    const previousCents = exactSalary(source.currentSalary);
    if (previousCents === null || (kind === 'RAISE' &&
        (exactSalary(source.requestedSalary) === null ||
         exactSalary(source.requestedSalary) <= previousCents ||
         offer.requestedSalary !== source.requestedSalary ||
         offer.currentSalary !== source.currentSalary))) throw reject();
    if (kind === 'RESIGN_REQ' &&
        (source.requestedSalary !== null || offer.requestedSalary !== undefined)) throw reject();

    const staffRef = ref('users', source.staffId);
    const staff = await read(staffRef);
    if (staff?.status !== 'ACTIVE' || staff.type !== source.role ||
        staff.teamId !== teamId || exactSalary(staff.salary) === null) throw reject();
    if (await read(ref('matchParticipantLocks', `team_${teamId}`))) throw reject();
    if (input.accept && kind === 'RAISE' &&
        exactSalary(staff.salary) !== previousCents) throw reject();

    if (input.accept) {
      if (kind === 'RAISE') tx.update(staffRef, {salary: source.requestedSalary});
      else tx.update(staffRef, {teamId: 'FREE', contract: 0, salary: 2500});
    }
    tx.update(offerRef, {
      status: input.accept ? 'ACCEPTED' : 'REJECTED',
      serverDecision: true, decidedBy: uid, decidedAt: now,
    });
    const result = {offerId: input.offerId, accepted: input.accept, kind, duplicate: false};
    tx.set(decisionRef, {
      teamId, bindingRevision: account.revision, offerId: input.offerId,
      staffId: source.staffId, accept: input.accept, actorUid: uid, decidedAt: now, result,
    });
    return result;
  });
}
