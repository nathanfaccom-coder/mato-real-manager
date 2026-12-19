import React from "react";
import { MoneyInput } from "../money/MoneyInput.jsx";

export function StaffCounterOfferForm({terms, setTerms, onSubmit, onCancel, busy = false, locked = false}) {
  return (
    <form onSubmit={e => { e.preventDefault(); if (!busy) onSubmit(); }}
      style={{marginTop:10, background:"#000", padding:10, borderRadius:5}}>
      <fieldset disabled={busy || locked} style={{border:0, margin:0, padding:0, minWidth:0}}>
        <label style={{display:"block", fontSize:12}}>Salário (₣)
          <MoneyInput className="input-field" aria-label="Salário da contraproposta" required
            value={terms.s} onChange={e => setTerms({...terms, s:e.target.value})} />
        </label>
        <label style={{display:"block", fontSize:12}}>Contrato (temporadas)
          <select className="input-field" value={terms.c} onChange={e => setTerms({...terms, c:e.target.value})}>
            {[1,2,3].map(n => <option key={n} value={n}>{n} {n===1?'temporada':'temporadas'}</option>)}
          </select>
        </label>
        <label style={{display:"block", fontSize:12}}>Multa (₣)
          <MoneyInput className="input-field" aria-label="Multa da contraproposta" required
            value={terms.cl} onChange={e => setTerms({...terms, cl:e.target.value})} />
        </label>
      </fieldset>
      <div style={{display:"flex", flexWrap:"wrap", gap:5, marginTop:8}}>
        <button className="btn btn-gold" type="submit" disabled={busy}>{locked ? "REPETIR ENVIO" : "ENVIAR CONTRAPROPOSTA"}</button>
        <button className="btn btn-red" type="button" disabled={busy || locked} onClick={onCancel}>VOLTAR</button>
      </div>
    </form>
  );
}
