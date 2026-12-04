const {test}=require('node:test'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process'),path=require('node:path');
const base=path.join(__dirname,'..','skills','agentloft-manager-lead-desk'),script=path.join(base,'scripts/report.cjs');
test('all nine skill report modes execute from the same sample model',()=>{
 for(const mode of ['daily','requests','opportunities','team','lead','property','searches','trends','changes']){
  const text=execFileSync(process.execPath,[script,'--sample','--mode',mode,'--person','103','--property','DEMO-202','--previous',path.join(base,'shared/sample-previous.json')],{encoding:'utf8'});
  const data=JSON.parse(text);assert.equal(data.mode,mode);assert.equal(data.sample,true);assert.equal(data.complete,true);assert.notEqual(data.result,undefined);
  if(mode==='daily'){assert.equal(data.result.metrics.inquiries,3);assert.equal(data.result.metrics.newSearches,1);assert.equal(data.result.actNow.length,3);}
  if(mode==='trends')assert.equal(data.result.length,14);
  if(mode==='changes')assert.equal(data.result.available,true);
 }
});
test('omitting data selection cannot silently answer using fictional leads',()=>{
 const r=spawnSync(process.execPath,[script,'--mode','daily'],{encoding:'utf8'});assert.equal(r.status,1);assert.equal(r.stdout,'');
});
