import { csv } from './csv.js'
import { choice, code, flag, InputError, nonNegativeInteger, object, rows, text, unique } from './safety.js'

const kinds = ['New','Existing update','Extension','Tax update','Bank update'] as const
const evidenceStates = ['Missing','Pending','Verified','Rejected'] as const
const actions = ['Validate','Clarify','Resubmit','Approve','Reject','Integrate'] as const
type State = 'Submitted'|'Under review'|'Clarification'|'Approved'|'Created'|'Updated'|'Integration failed'|'Rejected'|'Restricted'
type Event = { action: typeof actions[number]; actor: string; state: State; reason?: string }
type Request = {
  id:string; company:string; party:string; kind:typeof kinds[number]; restricted:boolean;
  revision:number; state:State; clarification?:'documents'|'party'|'manual'; history:Event[]
}

export function readVendorDirectory(input: unknown) {
  return unique(rows(input,'vendor directory').map(value=>{
    const row=object(value,'vendor')
    return {company:code(row.company,'company'),party:code(row.party,'party')}
  }), row=>row.company+'|'+row.party)
}

export function createOnboarding(directory: unknown) {
  const vendors = readVendorDirectory(directory)
  const requests = new Map<string, Request>()
  const commands = new Map<string,string>()
  const get = (id: string) => {
    const request=requests.get(code(id,'id'))
    if (!request) throw new InputError('id','request not found')
    return request
  }
  const register = (input:unknown) => {
    const data=object(input,'request')
    const id=code(data.id,'id')
    const company=code(data.company,'company')
    const party=code(data.party,'party')
    const kind=choice(data.kind,kinds,'kind')
    const restricted=flag(data.restricted ?? false,'restricted')
    if (requests.has(id)) throw new InputError('id','duplicate request')
    const request:Request={id,company,party,kind,restricted,revision:0,state:'Submitted',history:[]}
    requests.set(id,request)
    return structuredClone(request)
  }

  const apply=(id:string,input:unknown)=>{
    const cmd=object(input,'command')
    const request=get(id)
    const action=choice(cmd.action,actions,'action')
    const actor=code(cmd.actor,'actor')
    const commandId=code(cmd.commandId,'commandId')
    const revision=nonNegativeInteger(cmd.revision,'revision')
    const authorized=flag(cmd.authorized,'authorized')
    if (!authorized) throw new InputError('authorization','actor is not authorized')
    const documentFlag=flag(cmd.documents ?? false,'documents')
    const evidence=cmd.evidence === undefined ? undefined : unique(
      rows(cmd.evidence,'evidence checklist').map(item=>{
        const field=object(item,'evidence item')
        return {kind:code(field.kind,'evidence kind'),state:choice(field.state,evidenceStates,'evidence state')}
      }), item=>item.kind
    ).sort((a,b)=>a.kind<b.kind?-1:1)
    const documents=evidence === undefined ? documentFlag : evidence.length>0 && evidence.every(item=>item.state==='Verified')
    const partyVerified=flag(cmd.partyVerified ?? false,'partyVerified')
    const taxVerified=flag(cmd.taxVerified ?? false,'taxVerified')
    const failure=flag(cmd.transientFailure ?? false,'transientFailure')
    const bankVerifier=cmd.bankVerifier===undefined?undefined:code(cmd.bankVerifier,'bank verifier')
    const bankApprover=cmd.bankApprover===undefined?undefined:code(cmd.bankApprover,'bank approver')
    const reason=cmd.reason===undefined?undefined:text(cmd.reason,'reason')
    const key=request.id+'|'+commandId
    const fingerprint=JSON.stringify({action,actor,revision,documents,evidence,partyVerified,taxVerified,failure,bankVerifier,bankApprover,reason})
    const prior=commands.get(key)
    if(prior!==undefined) {
      if(prior!==fingerprint) throw new InputError('commandId','same command ID with a different payload')
      return {status:'duplicate',request:structuredClone(request)}
    }
    if(revision!==request.revision) throw new InputError('revision','stale workflow revision')

    const anyParty=vendors.some(v=>v.party===request.party)
    const local=vendors.some(v=>v.party===request.party && v.company===request.company)
    const invalidState=()=>{throw new InputError('state','action not allowed in '+request.state)}
    const evolve=(state:State,clarification?:Request['clarification'])=>{
      const next={...request,state,clarification,revision:request.revision+1,history:[...request.history,{action,actor,state,reason}]}
      requests.set(request.id,next)
      commands.set(key,fingerprint)
      return {status:'applied',request:structuredClone(next)}
    }
    switch(action) {
      case 'Validate':
        if(request.state!=='Submitted') return invalidState()
        if(request.restricted) return evolve('Restricted')
        if(!documents) return evolve('Clarification','documents')
        if(request.kind==='New' && anyParty) return evolve('Clarification','party')
        return evolve('Under review')
      case 'Clarify':
        if(request.state!=='Under review') return invalidState()
        if(!reason) throw new InputError('reason','clarification requires a reason')
        return evolve('Clarification','manual')
      case 'Resubmit':
        if(request.state!=='Clarification') return invalidState()
        if(!documents || (request.clarification==='party' && (!partyVerified || anyParty))) {
          throw new InputError('evidence','provide corrected evidence or register a request with the correct party and request type')
        }
        return evolve('Submitted')
      case 'Approve':
        if(request.state!=='Under review') return invalidState()
        if(evidence!==undefined && !documents) return evolve('Clarification','documents')
        if(request.kind==='New' && anyParty) return evolve('Clarification','party')
        if(request.kind==='Extension' && (!partyVerified || !anyParty || local)) throw new InputError('party','extension requires verified party present in another company only')
        if(request.kind!=='New' && request.kind!=='Extension' && (!partyVerified || !local)) throw new InputError('party','update requires a verified local vendor')
        if(request.kind==='Tax update' && !taxVerified) throw new InputError('tax','verification required')
        if(request.kind==='Bank update' && (!bankVerifier || !bankApprover || bankVerifier===bankApprover || bankApprover!==actor)) {
          throw new InputError('bank','independent verification and the current approver are required')
        }
        return evolve('Approved')
      case 'Reject':
        if(request.state!=='Under review' && request.state!=='Clarification') return invalidState()
        if(!reason) throw new InputError('reason','rejection requires a reason')
        return evolve('Rejected')
      case 'Integrate':
        if(request.state!=='Approved' && request.state!=='Integration failed') return invalidState()
        if(failure) return evolve('Integration failed')
        if(request.kind==='New' || request.kind==='Extension') {
          if((request.kind==='New' && anyParty) || local) return evolve('Clarification','party')
          vendors.push({company:request.company,party:request.party})
          return evolve('Created')
        }
        if(!local) throw new InputError('party','local vendor missing during reconciliation')
        return evolve('Updated')
    }
  }
  const list=()=>structuredClone([...requests.values()])
  return {register,apply,list}
}

export function queueSummary(requests: readonly Request[]) {
  return {
    completed:requests.filter(x=>x.state==='Created' || x.state==='Updated').length,
    pending:requests.filter(x=>['Submitted','Under review','Clarification','Approved'].includes(x.state)).length,
    failed:requests.filter(x=>x.state==='Integration failed').length,
    closed:requests.filter(x=>x.state==='Restricted' || x.state==='Rejected').length,
  }
}

export function bulkRegister(workflow: ReturnType<typeof createOnboarding>, input: unknown) {
  return rows(input,'vendor requests').map((row,index)=>{
    try {return {index,outcome:'registered',id:workflow.register(row).id}}
    catch (error) {
      if (!(error instanceof InputError)) throw error
      return {index,outcome:error.message.includes('duplicate request')?'duplicate':'invalid',field:error.field}
    }
  })
}

export function queueCsv(requests: readonly Request[]) {
  return csv(['Request','Company','Type','State','Revision'],
    requests.map(x=>[x.id,x.company,x.kind,x.state,x.revision]))
}
