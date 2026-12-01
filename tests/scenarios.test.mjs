import test from 'node:test'
import assert from 'node:assert/strict'
import { createOnboarding, bulkRegister, queueCsv, queueSummary } from '../dist/index.js'
const base={id:'R-1',company:'FIC-A',party:'P-NEW',kind:'New'}
const existing={company:'FIC-A',party:'P-A'}
const make=()=>createOnboarding([existing])
const cmd=(action,revision,extra={})=>({action,revision,commandId:'C-'+revision,actor:'REVIEWER',authorized:true,...extra})
const apply=(workflow,action,revision,extra)=>workflow.apply(base.id,cmd(action,revision,extra))
const begin=(fields={})=>{
 const w=make()
 w.register({...base,...fields})
 return w
}
test('new vendor, failure, retry, duplicate and stale or conflicting commands',()=>{
  const w=begin()
  apply(w,'Validate',0,{documents:true})
  assert.equal(apply(w,'Validate',0,{documents:true}).status,'duplicate')
  assert.throws(()=>apply(w,'Validate',0,{documents:false}),/different payload/)
  assert.throws(()=>apply(w,'Approve',0,{commandId:'OTHER'}),/stale/)
  apply(w,'Approve',1)
  assert.equal(apply(w,'Integrate',2,{transientFailure:true}).request.state,'Integration failed')
  assert.equal(apply(w,'Integrate',3).request.state,'Created')
  assert.equal(apply(w,'Integrate',3).status,'duplicate')
  assert.throws(()=>apply(w,'Integrate',4),/state/)
  assert.match(queueCsv(w.list()), /Created/)
})
test('updates and extensions require verified company-specific party evidence',()=>{
  const w=begin({kind:'Existing update',party:'P-A'})
  apply(w,'Validate',0,{documents:true})
  assert.throws(()=>apply(w,'Approve',1),/local vendor/)
  apply(w,'Approve',1,{partyVerified:true})
  assert.equal(apply(w,'Integrate',2).request.state,'Updated')
  const x=begin({kind:'Extension',party:'P-A',company:'FIC-B'})
  apply(x,'Validate',0,{documents:true})
  assert.throws(()=>apply(x,'Approve',1),/another company/)
  apply(x,'Approve',1,{partyVerified:true})
  assert.equal(apply(x,'Integrate',2).request.state,'Created')
})
test('duplicate party and missing evidence enter clarification and restrict resubmission',()=>{
  const duplicate=begin({party:'p-a'})
  assert.equal(apply(duplicate,'Validate',0,{documents:true}).request.clarification,'party')
  assert.throws(()=>apply(duplicate,'Resubmit',1,{documents:true,partyVerified:true}),/evidence/)
  const doc=begin()
  assert.equal(apply(doc,'Validate',0).request.clarification,'documents')
  assert.throws(()=>apply(doc,'Resubmit',1),/evidence/)
  assert.equal(apply(doc,'Resubmit',1,{documents:true}).request.state,'Submitted')
})
test('bank requires independent reviewer, tax requires verification, rejection requires reason',()=>{
  const bank=begin({kind:'Bank update',party:'P-A'})
  apply(bank,'Validate',0,{documents:true})
  assert.throws(()=>apply(bank,'Approve',1,{partyVerified:true,bankVerifier:'REVIEWER',bankApprover:'REVIEWER'}),/independent/)
  assert.equal(apply(bank,'Approve',1,{partyVerified:true,bankVerifier:'VERIFIER',bankApprover:'REVIEWER'}).request.state,'Approved')
  const tax=begin({kind:'Tax update',party:'P-A'})
  apply(tax,'Validate',0,{documents:true})
  assert.throws(()=>apply(tax,'Approve',1,{partyVerified:true}),/tax/)
  assert.throws(()=>apply(tax,'Reject',1),/reason/)
  assert.equal(apply(tax,'Approve',1,{partyVerified:true,taxVerified:true}).request.state,'Approved')
  assert.equal(apply(begin({restricted:true}),'Validate',0,{documents:true}).request.state,'Restricted')
})
test('bulk reports bad rows, private evidence stays out of exports and counts reconcile',()=>{
  const w=begin()
  const out=bulkRegister(w,[base,{kind:'invalid'},{...base,id:'R-2'}])
  assert.deepEqual(out.map(x=>x.outcome),['duplicate','invalid','registered'])
  assert.deepEqual(queueSummary(w.list()),{completed:0,pending:2,failed:0,closed:0})
  assert.doesNotMatch(queueCsv(w.list()),/P-NEW/)
  assert.throws(()=>apply(w,'Validate',0,{authorized:false}),/authorization/)
})
test('separately approved requests for the same party are reconciled on integration',()=>{
  const w=begin()
  w.register({...base,id:'R-2'})
  for (const id of ['R-1','R-2']) {
    w.apply(id,cmd('Validate',0,{documents:true}))
    w.apply(id,cmd('Approve',1))
  }
  assert.equal(w.apply('R-1',cmd('Integrate',2)).request.state,'Created')
  assert.equal(w.apply('R-2',cmd('Integrate',2)).request.state,'Clarification')
})

test('queue totals independently reconcile completed, pending and retryable requests',()=>{
  const w=make()
  for (let index=0; index<6; index++) w.register({...base,id:'REQ-'+index,party:'P-NEW-'+index})
  for (const [index, fail] of [[0,false],[1,true]]) {
    const key='REQ-'+index
    w.apply(key,cmd('Validate',0,{documents:true}))
    w.apply(key,cmd('Approve',1))
    w.apply(key,cmd('Integrate',2,{transientFailure:fail}))
  }
  assert.deepEqual(queueSummary(w.list()),{completed:1,pending:4,failed:1,closed:0})
})

test('metadata-only evidence overrides legacy flags and rejects duplicate kinds',()=>{
  const w=begin()
  const pending=[{kind:'SCOPE',state:'Pending'}]
  assert.equal(apply(w,'Validate',0,{documents:true,evidence:pending}).request.clarification,'documents')
  assert.throws(()=>apply(w,'Resubmit',1,{evidence:[...pending,{kind:'scope',state:'Verified'}]}),/duplicate/)
  const verified=[{kind:'SCOPE',state:'Verified'},{kind:'SERVICE-TERMS',state:'Verified'}]
  assert.equal(apply(w,'Resubmit',1,{evidence:verified}).request.state,'Submitted')
  assert.equal(apply(w,'Resubmit',1,{evidence:[...verified].reverse()}).status,'duplicate')
  apply(w,'Validate',2,{evidence:verified})
  assert.equal(apply(w,'Approve',3,{evidence:[{kind:'SCOPE',state:'Rejected'}]}).request.state,'Clarification')
  assert.doesNotMatch(queueCsv(w.list()),/SCOPE/)
})
