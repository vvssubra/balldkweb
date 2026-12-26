// Bundle the generated pages into a single Sites ESM Worker. Only reviewed asset types ship.
import {existsSync,renameSync,mkdtempSync,readdirSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {extname} from 'node:path';
import {resultTools} from './resources.mjs';
const types={'.html':'text/html; charset=utf-8','.xml':'application/xml','.txt':'text/plain','.js':'text/javascript; charset=utf-8','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'};
const files={};
for(const name of readdirSync('preview',{recursive:true})){
 const mime=types[extname(name)]||(name.endsWith('/LICENSE')?'text/plain':'');
 if(!mime||name.startsWith('.')||name.includes('/.'))continue;
 const ui=/^(publisher|eventdesk|insights|team|workbench|studio)\.js$/.test(name);
 const url=(ui?'/studio/ui/':'/')+name.replace(/index\.html$/,'');
 const binary=mime.startsWith('image/')||mime.startsWith('font/');
 files[url]=[mime,readFileSync('preview/'+name,binary?'base64':'utf8'),binary];
}
if(existsSync('dist'))renameSync('dist',mkdtempSync('qa/artifacts/previous-worker-')+'/dist');
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
// Run the same questionnaire and calculator code in an isolated module scope.
const model=file=>'(()=>{const module={exports:{}},globalThis={},document=undefined;\n'+readFileSync('src/'+file+'.js','utf8')+'\nreturn module.exports;})();\n';
const models='const riseModel='+model('score-engine')+'const calcModel='+model('calculators')+'const resultTools='+JSON.stringify(resultTools)+';\n';
const parts=['results','enquiries','whatsapp','inbox','team','studio','digest','publisher','eventdesk','insights','discussion'].map(name=>
 readFileSync('src/'+name+'.mjs','utf8').replace(/^import (?:riseModel|calcModel) from '\.\/(?:score-engine|calculators)\.js';$/gm,'').replace(/^import \{(?:sharedResult|resultTools|guideText|whatsappSender|studioRole|canPublish|sendBallaEmail,emailOrigin|ownerMail)\} from '\.\/(?:enquiries|whatsapp|studio|results|resources)\.mjs';$/gm,'').replace(/^export (?=(?:async )?function )/gm,''));
const worker=models+parts.join('\n')+
  '\nconst published='+JSON.stringify(files)+';\n'+readFileSync('src/worker.mjs','utf8');
writeFileSync('dist/server/index.js',worker);
