import {mkdirSync,cpSync,writeFileSync,readFileSync,existsSync,renameSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {origin,channels,businessEmail} from './config.mjs';
import {header, footer, esc} from './shared.mjs';
import {monogram} from './graphics.mjs';
import {pages} from './pages.mjs';

mkdirSync('qa/artifacts',{recursive:true});
const root = mkdtempSync('qa/artifacts/build-');
const save=(path,content)=>writeFileSync(join(root,path),content);
const person={'@type':'Person','@id':origin+'/#balla',name:'Balla DK',email:businessEmail,url:origin+'/#balla',sameAs:channels.map(c=>c[1]),image:origin+'/assets/portrait-hero.jpg'};
const schema=(obj)=>`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...obj}).replaceAll('<','\\u003c')}</script>`;
function layout(path,title,description,body,img,post){
 const url=origin+path;
 const cover=origin+'/assets/'+(img.endsWith('svg')?'portrait-hero.jpg':img);
 const article=post?schema({'@type':'BlogPosting',headline:post.title,datePublished:post.published,description,author:person,mainEntityOfPage:url,url,image:cover,articleSection:post.category,inLanguage:'en-MY'}):'';
 const crumbs=[['Home','/'],...(post?[['Blog','/blog/']]:[]),[post?.title||title.split(' | ')[0],path]];
 return `<!doctype html>
<html lang="en-MY"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}"><meta name="theme-color" content="#ffffff">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${cover}"><meta property="og:site_name" content="Balla DK">
<meta property="og:type" content="${post?'article':'website'}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/mark.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/dm-sans/files/dm-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/identity.css">
${path.startsWith('/resources/')?'<link rel="stylesheet" href="/calculators.css"><script defer src="/calculators.js"></script>':''}
${path==='/'?'<link rel="stylesheet" href="/gallery.css"><script src="/bookmarks.js"></script><script defer src="/gallery.js"></script>':''}
<script defer src="/app.js"></script>
${path==='/scorecard/'?'<script defer src="/score-engine.js"></script><script defer src="/assessment.js"></script>':''}
${path==='/'?schema({'@type':'WebSite',url:origin+'/',name:'Balla DK',author:person}):schema({'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,u],i)=>({'@type':'ListItem',position:i+1,name,item:origin+u}))})}
${path==='/'?schema(person):''}${article}
</head><body>${header(path)}<main id="main" tabindex="-1">${body}</main>${footer}</body></html>`;
}
for(const [url,title,desc,page,image,post] of pages){
 mkdirSync(join(root,url),{recursive:true});
 save(url+'index.html',layout(url,title,desc,page(),image,post));
}
save('404.html',layout('/404.html','Page not found | Balla DK','Return to Balla DK.', '<section class="wrap pad"><h1>Page not found.</h1><a class="btn forest" href="/">Go home</a></section>','portrait-hero.jpg').replace('<title>', '<meta name="robots" content="noindex"><title>'));
save('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(([p])=>`<url><loc>${origin}${p}</loc></url>`).join('\n')}
</urlset>`);
save('robots.txt',`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /inbox/\nDisallow: /login/\nDisallow: /studio/\nSitemap: ${origin}/sitemap.xml\n`);
save('mark.svg',monogram.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#0b1933'));
for (const file of ['assets','studio.css','team.css','team.js','workbench.css','workbench.js','discussion.js','discussion.css','eventdesk.js','eventdesk.css','publisher.js','publisher.css','insights.js','insights.css','measure.js','measure.css','studio.js','gallery.js','gallery.css','app.js','styles.css','bookmarks.js','score-engine.js','assessment.js','identity.css','calculators.js','calculators.css']) cpSync('src/'+file,join(root,file),{recursive:true});
const paths = new Set(pages.map(([p])=>p));
for (const [url] of pages){
 const html=readFileSync(join(root,url,'index.html'),'utf8');
 if ((html.match(/<h1[ >]/g)||[]).length!==1||html.includes('undefined')) throw Error('Check headings/copy '+url);
 for (const [,link] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)){
   const [path,hash]=link.replace(/\?[^#]*/,'').split('#');
   if(!paths.has(path)&&!existsSync(join(root,path)))throw Error('Missing '+link);
   if(hash&&!readFileSync(join(root,path,'index.html'),'utf8').includes('id="'+hash+'"')) throw Error('Missing section '+link);
 }
}
if(existsSync('preview')){
 const backup=mkdtempSync('qa/artifacts/previous-');
 renameSync('preview',join(backup,'preview'));
}
renameSync(root,'preview');
await import('./bundle.mjs');
console.log('Built and checked '+paths.size+' pages including '+pages.filter(p=>p[5]).length+' articles.');
