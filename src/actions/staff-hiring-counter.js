import {staffCounterAction} from "../game/staff-counter-eligibility.js";

const rejected = {state:"rejected", message:"Contraproposta indisponível. Atualize a caixa de entrada."};
const unknown = {state:"unknown", message:"Não foi possível confirmar. Repita a mesma ação."};

export function createStaffCounterActions({enabled, user, ref, submit, decide}) {
  async function execute(offer, mode, api, input, message) {
    if (!enabled || !ref?.current || !api || staffCounterAction(user, offer) !== mode)
      return rejected;
    const scope = JSON.stringify([user.type, user.data.id, offer.id, mode]);
    const key = JSON.stringify(input);
    const state = ref.current[scope] ||= {key, requestId:crypto.randomUUID(), busy:false};
    if (state.key !== key || state.busy) return unknown;
    state.busy = true;
    try {
      await api({requestId:state.requestId, offerId:offer.id, ...input});
      delete ref.current[scope];
      return {state:"done", message};
    } catch (error) {
      if (['STAFF_HIRING_COUNTER_REJECTED','STAFF_HIRING_COUNTER_DECISION_REJECTED'].includes(error?.code)) {
        delete ref.current[scope];
        return rejected;
      }
      return unknown;
    } finally {
      state.busy = false;
    }
  }
  return {
    submitStaffHiringCounter(offer, salary, contract, clause) {
      if ([salary, contract, clause].some(x => x == null || String(x).trim() === "" || !Number.isFinite(Number(x))))
        return {state:"invalid", message:"Informe salário, duração e multa válidos."};
      return execute(offer, "submit", submit,
        {expectedRevision:0, salary:Number(salary), contract:Number(contract), clause:Number(clause)},
        "Contraproposta enviada ao clube.");
    },
    decideStaffHiringCounter(offer, accept) {
      if (typeof accept !== "boolean") return rejected;
      return execute(offer, "decide", decide, {expectedRevision:1, accept},
        accept ? "Contraproposta aceita." : "Contraproposta recusada.");
    },
  };
}
