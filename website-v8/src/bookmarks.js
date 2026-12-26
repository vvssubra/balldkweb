const oldLinks={home:'/',about:'/#balla',rise:'/#rise',insights:'/blog/',faq:'/#questions',financial:'/financial/',career:'/career/',blog:'/blog/',scorecard:'/scorecard/'};
function restoreLink(){
 const match=location.hash.match(/^#\/(home|about|rise|financial|career|insights|blog|scorecard|faq)(?:\?.*)?$/);
 if(match){const url=new URL(oldLinks[match[1]],location.href);url.search=location.search;location.replace(url.href)}
}
restoreLink();window.addEventListener('hashchange',restoreLink);
