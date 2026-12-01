import { readFile } from 'node:fs/promises'
import { createOnboarding, bulkRegister, queueCsv, queueSummary } from '../dist/index.js'
const load = name => readFile(new URL(`../sample-data/${name}.json`,import.meta.url),'utf8').then(JSON.parse)
const workflow=createOnboarding((await load('odata')).value)
console.log(bulkRegister(workflow,await load('requests')))
const id='REQ-001'
for (const [revision,action] of ['Validate','Approve','Integrate'].entries()) {
  console.log(workflow.apply(id,{action,revision,commandId:'ACTION-'+revision,actor:'DEMO-MAKER',authorized:true,evidence:[{kind:'SERVICE-SCOPE',state:'Verified'}]}).status)
}
console.log(queueSummary(workflow.list()))
console.log(queueCsv(workflow.list()))
