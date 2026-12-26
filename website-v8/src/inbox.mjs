// Legacy links are bookmarks only. All reads and mutations live in Studio.
export function inbox(request,allowed) {
  const url=new URL(request.url);
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
  if(allowed!==true)return new Response(null,{status:403,headers});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
  const raw=url.searchParams.get('filter');
  const filter=url.pathname==='/inbox/test'?'tests':
    ['pending','whatsapp','financial','career','guides','sent','replied','tests','all'].includes(raw)?raw:'pending';
  return new Response(null,{status:303,headers:{...headers,Location:'/studio/#leads/'+filter}});
}
