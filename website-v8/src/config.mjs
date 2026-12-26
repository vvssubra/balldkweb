// Node build time only. Publish absolute metadata for the host being built.
export const origin = process.env.SITE_URL || 'https://staging.example.com';
if(!origin.startsWith('https://') || new URL(origin).origin!==origin)throw Error('SITE_URL must be an HTTPS origin without a trailing slash');
export const businessEmail = 'info@balladk.com';
export const phone = '60122202217';
export const navigation = [
  ['/#rise','R.I.S.E.™'],['/financial/','For clients'],['/career/','Join my team'],['/#balla','About'],['/resources/','Calculators'],['/blog/','Blog'],['/#speaking','Speaking']
];
export const channels = [["Instagram","https://www.instagram.com/balla_dk/"],["Facebook","https://www.facebook.com/1339832122542275"],["TikTok","https://www.tiktok.com/@balla.dk"],["YouTube","https://www.youtube.com/@balla_dk"],["LinkedIn","https://my.linkedin.com/in/ballamurugan"]];
export const contact = (subject = 'where to start') =>
  `https://wa.me/${phone}?text=${encodeURIComponent('Hi Balla, I’d like to talk about ' + subject + '.')}`;
export const offers = [
 {name:'R.I.S.E.™ Scorecard',url:'/scorecard/',label:'Free Scorecard',available:true}
];
