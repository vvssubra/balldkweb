// Bundle the generated pages into a single Sites ESM Worker. Only reviewed asset types ship.
import {existsSync,renameSync,mkdtempSync,readdirSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {extname} from 'node:path';
const types={'.html':'text/html; charset=utf-8','.xml':'application/xml','.txt':'text/plain','.js':'text/javascript; charset=utf-8','.css':'text/css','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.svg':'image/svg+xml'};
const files={};
for(const name of readdirSync('preview',{recursive:true})){
 const mime=types[extname(name)]||(name.endsWith('/LICENSE')?'text/plain':'');
 if(!mime||name.startsWith('.')||name.includes('/.'))continue;
 const url='/'+name.replace(/index\.html$/,'');
 const binary=mime.startsWith('image/')||mime.startsWith('font/');
 files[url]=[mime,readFileSync('preview/'+name,binary?'base64':'utf8'),binary];
}
if(existsSync('dist'))renameSync('dist',mkdtempSync('qa/artifacts/previous-worker-')+'/dist');
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
const parts=['enquiries','whatsapp','inbox','studio','digest','publisher','eventdesk','insights','discussion'].map(name=>
 readFileSync('src/'+name+'.mjs','utf8').replace(/^import \{(?:guideText|whatsappSender|studioRole|canPublish|sendBallaEmail,emailOrigin|ownerMail)\} from '\.\/(?:enquiries|whatsapp|studio)\.mjs';$/gm,'').replace(/^export (?=(?:async )?function )/gm,''));
const worker=parts.join('\n')+
  '\nconst published='+JSON.stringify(files)+';\n'+readFileSync('src/worker.mjs','utf8');
writeFileSync('dist/server/index.js',worker);
