import {validDocumentId} from '../src/matches/validate.js';
const roles = ['COACH','DOCTOR','SCOUT','ASSISTANT'];
const reject = () => Object.assign(Error('Proposta de contratação indisponível.'), {code:'STAFF_HIRING_DECISION_REJECTED'});
const cents = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && Number.isSafeInteger(Math.round(n*100)) && Math.abs(n*100-Math.round(n*100)) <= 0.00001 ? Math.round(n*100) : null;

// Only original free-agent proposals; counteroffers require a separate trusted revision protocol.
export async function decideStaffHiring(db, uid, input, {now=Date.now()}={}) {
  if (!validDocumentId(uid) || !input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(k=>!['requestId','offerId','accept'].includes(k)) ||
      !validDocumentId(input.requestId) || !validDocumentId(input.offerId) || typeof input.accept !== 'boolean') throw reject();
  return db.runTransaction(async tx=>{
    const ref=(c,id)=>db.collection(c).doc(id);
    const read=async r=>{const s=await tx.get(r);return s.exists?s.data():null;};
    const gate=await read(ref('serverConfig','matchAutomation'));
    if(gate?.enabled!==true || gate.schemaVersion!==1) throw reject();
    const actor=await read(ref('authAccounts',uid));
    if(actor?.active!==true || !roles.includes(actor.type) || !validDocumentId(actor.entityId) ||
       !Number.isSafeInteger(actor.revision) || actor.revision<1) throw reject();
    const staffId=actor.entityId;
    const owner=await read(ref('accountEntityOwners', 'users_'+staffId));
    if(owner?.uid!==uid || owner.type!==actor.type || owner.entityId!==staffId) throw reject();
    const decisionRef=ref('serverConfig/staffHiringDecision_'+uid+'/operations',input.requestId);
    const prior=await read(decisionRef);
    if(prior){
      if(prior.staffId!==staffId || prior.revision!==actor.revision || prior.offerId!==input.offerId || prior.accept!==input.accept) throw reject();
      return {...prior.result,duplicate:true};
    }
    const offerRef=ref('offers',input.offerId),offer=await read(offerRef);
    if(offer?.type!=='COACH_OFFER' || offer.status!=='PENDING' || offer.serverCreated!==true ||
       offer.recipientId!==staffId || offer.coachId!==staffId || !validDocumentId(offer.sourceUid) || !validDocumentId(offer.sourceRequestId)) throw reject();
    const sourceRef=ref('serverConfig/staffHiring_'+offer.sourceUid+'/operations',offer.sourceRequestId);
    const source=await read(sourceRef);
    if(!source || source.decision || source.counter || source.result?.offerId!==input.offerId || source.staffId!==staffId ||
       source.staffUid!==uid || source.staffBindingRevision!==actor.revision || source.role!==actor.type ||
       !validDocumentId(source.teamId) || offer.teamId!==source.teamId || offer.senderId!==source.teamId || offer.staffType!==actor.type) throw reject();
    const terms=source.terms;
    const salary=cents(terms?.salary);
    if(salary===null || salary<=0 || cents(terms?.clause)===null || ![1,2,3].includes(terms?.contract) ||
       ['salary','clause','contract'].some(k=>offer[k]!==terms[k]) || (offer.luvas!==undefined && offer.luvas!==0)) throw reject();
    const teamId=source.teamId, director=await read(ref('authAccounts',offer.sourceUid));
    const teamOwner=await read(ref('accountEntityOwners','teams_'+teamId));
    if(director?.active!==true || director.type!=='TEAM' || director.entityId!==teamId || director.revision!==source.bindingRevision ||
       teamOwner?.uid!==offer.sourceUid || teamOwner.type!=='TEAM' || teamOwner.entityId!==teamId) throw reject();
    const teamRef=ref('teams',teamId),team=await read(teamRef);
    const staffRef=ref('users',staffId),staff=await read(staffRef);
    if(team?.status!=='ACTIVE' || staff?.status!=='ACTIVE' || staff.type!==actor.type) throw reject();
    if(input.accept){
      const balance=cents(team.balance);
      if(staff.teamId!=='FREE' || balance===null || balance<salary || await read(ref('matchParticipantLocks','team_'+teamId))) throw reject();
      const incumbents=await tx.get(db.collection('users').where('teamId','==',teamId).where('type','==',actor.type).where('status','==','ACTIVE').limit(2));
      // Ambiguous legacy rosters must be repaired, never silently dismiss multiple people.
      if(incumbents.docs.length>1) throw reject();
      for(const incumbent of incumbents.docs) tx.update(incumbent.ref,{teamId:'FREE',contract:0});
      tx.update(staffRef,{teamId,salary:terms.salary,contract:terms.contract,clause:terms.clause});
      tx.update(teamRef,{balance:(balance-salary)/100});
    }
    const result={offerId:input.offerId,accepted:input.accept,duplicate:false};
    tx.update(offerRef,{status:input.accept?'ACCEPTED':'REJECTED',serverDecision:true,decidedAt:now});
    tx.update(sourceRef,{decision:{accepted:input.accept,uid,at:now}});
    tx.set(decisionRef,{staffId,revision:actor.revision,offerId:input.offerId,accept:input.accept,result});
    return result;
  });
}
