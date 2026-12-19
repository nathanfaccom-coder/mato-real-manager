import {validDocumentId} from '../src/matches/validate.js';

const roles = ['COACH','DOCTOR','SCOUT','ASSISTANT'];
const reject = () => Object.assign(Error('Contraproposta indisponível.'), {code:'STAFF_HIRING_COUNTER_DECISION_REJECTED'});
const cents = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 &&
  Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) <= 0.00001
  ? Math.round(n * 100) : null;

export async function decideStaffHiringCounter(db, uid, input, {now = Date.now()} = {}) {
  if (!validDocumentId(uid) || !input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k => !['requestId','offerId','expectedRevision','accept'].includes(k)) ||
      !validDocumentId(input.requestId) || !validDocumentId(input.offerId) ||
      input.expectedRevision !== 1 || typeof input.accept !== 'boolean') throw reject();
  return db.runTransaction(async tx => {
    const ref = (c,id) => db.collection(c).doc(id);
    const read = async r => {const s = await tx.get(r); return s.exists ? s.data() : null;};
    const gate = await read(ref('serverConfig','matchAutomation'));
    if (gate?.enabled !== true || gate.schemaVersion !== 1) throw reject();
    const director = await read(ref('authAccounts',uid));
    if (director?.active !== true || director.type !== 'TEAM' || !validDocumentId(director.entityId) ||
        !Number.isSafeInteger(director.revision) || director.revision < 1) throw reject();
    const teamId = director.entityId;
    const owner = await read(ref('accountEntityOwners','teams_'+teamId));
    if (owner?.uid !== uid || owner.type !== 'TEAM' || owner.entityId !== teamId) throw reject();

    const offerRef = ref('offers',input.offerId);
    const offer = await read(offerRef);
    if (offer?.type !== 'COACH_OFFER' || offer.serverCreated !== true || offer.sourceUid !== uid ||
        !validDocumentId(offer.sourceRequestId) || offer.teamId !== teamId ||
        offer.recipientId !== teamId || offer.counterRevision !== input.expectedRevision) throw reject();
    const sourceRef = ref('serverConfig/staffHiring_'+uid+'/operations',offer.sourceRequestId);
    const source = await read(sourceRef);
    if (source?.result?.offerId !== input.offerId || source.teamId !== teamId ||
        source.bindingRevision !== director.revision || !roles.includes(source.role) ||
        !validDocumentId(source.staffId) || !validDocumentId(source.staffUid) ||
        offer.staffType !== source.role || offer.coachId !== source.staffId || offer.senderId !== source.staffId ||
        source.counter?.revision !== input.expectedRevision || !validDocumentId(source.counter.requestId)) throw reject();
    const {staffId,staffUid,role} = source;
    const staffAccount = await read(ref('authAccounts',staffUid));
    const staffOwner = await read(ref('accountEntityOwners','users_'+staffId));
    if (staffAccount?.active !== true || staffAccount.entityId !== staffId || staffAccount.type !== role ||
        staffAccount.revision !== source.staffBindingRevision || staffOwner?.uid !== staffUid ||
        staffOwner.type !== role || staffOwner.entityId !== staffId) throw reject();

    const terms = source.counter.terms;
    const salary = cents(terms?.salary);
    if (salary === null || salary <= 0 || cents(terms?.clause) === null ||
        ![1,2,3].includes(terms?.contract) || ['salary','contract','clause'].some(k => offer[k] !== terms[k]) ||
        (offer.luvas !== undefined && offer.luvas !== 0)) throw reject();
    const opRef = ref('serverConfig/staffHiringCounterDecision_'+uid+'/operations',input.requestId);
    const prior = await read(opRef);
    if (prior) {
      if (prior.offerId !== input.offerId || prior.teamId !== teamId || prior.directorRevision !== director.revision ||
          prior.staffId !== staffId || prior.staffUid !== staffUid || prior.staffRevision !== staffAccount.revision ||
          prior.accept !== input.accept || prior.revision !== input.expectedRevision ||
          prior.counterRequestId !== source.counter.requestId ||
          source.decision?.requestId !== input.requestId || source.decision?.revision !== input.expectedRevision ||
          source.decision?.uid !== uid || source.decision?.accepted !== input.accept) throw reject();
      return {...prior.result,duplicate:true};
    }
    if (source.decision || offer.status !== 'COUNTERED') throw reject();
    if (input.accept) {
      const teamRef = ref('teams',teamId), staffRef = ref('users',staffId);
      const team = await read(teamRef), staff = await read(staffRef);
      const balance = cents(team?.balance);
      if (team?.status !== 'ACTIVE' || staff?.status !== 'ACTIVE' || staff.type !== role || staff.teamId !== 'FREE' ||
          balance === null || balance < salary || await read(ref('matchParticipantLocks','team_'+teamId))) throw reject();
      const incumbents = await tx.get(db.collection('users').where('teamId','==',teamId)
        .where('type','==',role).where('status','==','ACTIVE').limit(2));
      if (incumbents.docs.length > 1) throw reject();
      for (const incumbent of incumbents.docs) tx.update(incumbent.ref,{teamId:'FREE',contract:0});
      tx.update(staffRef,{teamId,salary:terms.salary,contract:terms.contract,clause:terms.clause});
      tx.update(teamRef,{balance:(balance-salary)/100});
    }
    const result = {offerId:input.offerId,revision:input.expectedRevision,accepted:input.accept,duplicate:false};
    tx.update(offerRef,{status:input.accept?'ACCEPTED':'REJECTED',serverDecision:true,decidedAt:now});
    tx.update(sourceRef,{decision:{requestId:input.requestId,revision:input.expectedRevision,accepted:input.accept,uid,at:now}});
    tx.set(opRef,{offerId:input.offerId,teamId,directorRevision:director.revision,staffId,staffUid,
      staffRevision:staffAccount.revision,revision:input.expectedRevision,counterRequestId:source.counter.requestId,
      accept:input.accept,result});
    return result;
  });
}
