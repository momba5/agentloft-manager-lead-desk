// AgentLoft Manager Lead Desk. Another Fabulous Creation by Omnishun.com, built for AgentLoft users. https://omnishun.com/
const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'..');
let html=fs.readFileSync(path.join(base,'assets/dashboard.html'),'utf8');
const snapshot=process.argv[3], previous=process.argv[4];
const replacements={'__MODEL_SOURCE__':fs.readFileSync(path.join(base,'shared/report-model.cjs'),'utf8'),'__SAMPLE_DATA__':fs.readFileSync(snapshot||path.join(base,'shared/sample.json'),'utf8'),'__PREVIOUS_DATA__':previous?fs.readFileSync(previous,'utf8'):snapshot?'null':fs.readFileSync(path.join(base,'shared/sample-previous.json'),'utf8')};
JSON.parse(replacements.__SAMPLE_DATA__);JSON.parse(replacements.__PREVIOUS_DATA__);
for(const [token,value] of Object.entries(replacements))html=html.replace(token,()=>value.replace(/<\/script/gi,'<\\/script'));
if(/__(?:MODEL_SOURCE|SAMPLE_DATA|PREVIOUS_DATA)__/.test(html))throw new Error('Unresolved preview token');
const destination=process.argv[2];if(!destination)throw new Error('Provide an explicit destination for the preview fragment.');
if(Buffer.byteLength(html)>1000000)throw new Error('Snapshot exceeds the inline display size; use a bounded scope or the text report.');
fs.writeFileSync(destination,html);console.log('Built dashboard: '+Buffer.byteLength(html)+' bytes.');
