import React, {useState} from "react";
import {StaffCounterOfferForm} from "./StaffCounterOfferForm.jsx";
import {staffCounterAction} from "../game/staff-counter-eligibility.js";

export function SecureStaffCounterControls({user, offer, onSubmit, onDecide}) {
  const mode = staffCounterAction(user, offer);
  const [editing, setEditing] = useState(false);
  const [terms, setTerms] = useState(() => ({s:offer.salary, c:offer.contract, cl:offer.clause}));
  const [pending, setPending] = useState(null);
  const [result, setResult] = useState(null);
  if (!mode) return null;

  async function perform(kind, handler) {
    if (pending || result?.state === 'done' || result?.state === 'rejected') return;
    setPending(kind);
    try {
      setResult({...await handler(), kind});
    } catch {
      setResult({state:'unknown', kind, message:'Não foi possível confirmar. Repita a mesma ação.'});
    } finally {
      setPending(null);
    }
  }

  const ended = ['done','rejected'].includes(result?.state);
  const uncertain = result?.state === 'unknown';
  return <div style={{width:'100%', minWidth:0}}>
    {!ended && mode === 'submit' && (!editing ?
      <button className="btn btn-blue" type="button" onClick={() => setEditing(true)}>NEGOCIAR</button> :
      <StaffCounterOfferForm terms={terms} setTerms={setTerms} busy={!!pending} locked={uncertain}
        onCancel={() => {setEditing(false);setResult(null);}}
        onSubmit={() => perform('submit', () => onSubmit(offer, terms.s, terms.c, terms.cl))} />
    )}
    {!ended && mode === 'decide' &&
      <div style={{display:'flex', gap:5, flexWrap:'wrap'}}>
        {[[true,'ACEITAR CONDIÇÕES'],[false,'RECUSAR CONTRAPROPOSTA']].map(([accept,label]) =>
          <button key={label} type="button" className={accept?'btn btn-green':'btn btn-red'}
            disabled={!!pending || (uncertain && result.kind!==label)}
            onClick={() => perform(label, () => onDecide(offer, accept))}>{label}</button>)}
      </div>
    }
    {result?.message && <p role="status" style={{margin:'8px 0'}}>{result.message}</p>}
  </div>;
}
