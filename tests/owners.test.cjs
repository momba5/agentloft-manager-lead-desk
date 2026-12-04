const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process'),path=require('node:path');
const base=path.join(__dirname,'..','skills','agentloft-manager-lead-desk'),script=path.join(base,'scripts/owners.cjs');
test('owner list covers every sample lead once and marks the configured self owner',()=>{
 const out=JSON.parse(execFileSync(process.execPath,[script,path.join(base,'shared/sample.json')],{encoding:'utf8'}));
 assert.equal(out.sample,true);
 assert.equal(out.owners.reduce((n,o)=>n+o.leads,0),12);
 assert.equal(out.owners.filter(o=>o.is_self).length,1);
 assert.equal(out.owners.find(o=>o.is_self).owner_id,'7');
 assert.ok(out.owners.every(o=>o.examples.length<=3));
});
test('owner list refuses to run without a snapshot',()=>{
 const r=spawnSync(process.execPath,[script],{encoding:'utf8'});assert.equal(r.status,1);
});
