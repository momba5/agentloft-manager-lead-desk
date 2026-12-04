// AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/
// Lists current owner IDs in a snapshot so the manager can say which one is theirs
// and optionally label the others. AgentLoft's API returns owner IDs, not names.
const fs=require('node:fs');
const input=process.argv[2];
if(!input||input==='--help'){console.log('node owners.cjs <snapshot.json>');process.exit(input?0:1);}
try{
  const s=JSON.parse(fs.readFileSync(input,'utf8'));
  if(!Array.isArray(s.people))throw new Error('Snapshot has no people list.');
  const groups=new Map();
  for(const p of s.people){
    const key=p.assigned_user_id===null||p.assigned_user_id===undefined?'unassigned':String(p.assigned_user_id);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({id:p.id,name:p.name||'Lead '+p.id});
  }
  const labels=s.owners||{};
  const rows=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length).map(([owner,leads])=>({
    owner_id:owner,
    label:owner==='unassigned'?'Unassigned':labels[owner]||null,
    is_self:s.self_owner_id!=null&&String(s.self_owner_id)===owner,
    leads:leads.length,
    examples:leads.slice(0,3)
  }));
  console.log(JSON.stringify({sample:s.sample===true,collected_at:s.collected_at,people_complete:s.coverage?.people?.complete??null,owners:rows},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}
