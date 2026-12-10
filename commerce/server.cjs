'use strict';
const {createHash,timingSafeEqual}=require('node:crypto');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {ledger}=require('./ledger.cjs'),{PLANS}=require('../src/license.cjs');
const STATIC=Object.freeze({'/':['site.html','text/html; charset=utf-8'],'/site.css':['site.css','text/css; charset=utf-8'],'/portal.js':['portal.js','text/javascript; charset=utf-8'],'/admin':['admin.html','text/html; charset=utf-8'],'/admin.js':['admin.js','text/javascript; charset=utf-8']});
function server({db,privatePem=null,adminToken=null}){
 if(adminToken!==null&&(typeof adminToken!=='string'||adminToken.length<32))throw Error('Admin access requires a strong private token.');
 const hash=t=>createHash('sha256').update(t).digest();
 const rate=new Map();let requests=0,windowAt=Date.now();
 return http.createServer(async(req,res)=>{
  const origin='http://127.0.0.1:'+req.socket.localPort;
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  const reply=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  if(req.headers.host!=='127.0.0.1:'+req.socket.localPort||req.headers.origin&&req.headers.origin!==origin)return reply(403,{error:'Local portal only.'});
  const route=req.url;const token=String(req.headers.authorization||'').replace(/^Bearer /,'');const admin=!!adminToken&&token.length<=512&&timingSafeEqual(hash(token),hash(adminToken));if(req.method==='GET'&&Object.hasOwn(STATIC,route)){const [name,mime]=STATIC[route];res.writeHead(200,{'Content-Type':mime});return res.end(fs.readFileSync(path.join(__dirname,name)));}
  if(req.method==='GET'&&route==='/api/plans')return reply(200,{mode:'local-preview',checkout:false,plans:PLANS,signingConfigured:!!privatePem});
  if(req.method!=='POST'||!['/api/order','/api/status','/api/activate','/api/register','/api/login','/api/logout','/api/account','/api/my-orders','/api/request','/api/my-activate','/api/admin/list','/api/admin/approve','/api/admin/revoke','/api/admin/devices'].includes(route))return reply(404,{error:'Not found.'});
  if(req.headers['content-type']!=='application/json')return reply(415,{error:'JSON required.'});
  if(Date.now()-windowAt>=60000){windowAt=Date.now();requests=0;rate.clear();}
  if(++requests>90)return reply(429,{error:'Wait before retrying.'});
  if(['/api/order','/api/register','/api/login','/api/request'].includes(route)){const n=rate.get('orders')||0;if(n>=10)return reply(429,{error:'Too many order requests.'});rate.set('orders',n+1);}
  try{let size=0,body='';for await(const chunk of req){size+=chunk.length;if(size>8192){reply(413,{error:'Request too large.'});return;}body+=chunk.toString('utf8');}const p=JSON.parse(body);if(!p||typeof p!=='object')throw Error();
   if(route.startsWith('/api/admin/')){if(!admin)return reply(403,{error:'Administrator access required.'});if(route==='/api/admin/list')return reply(200,{orders:db.list(),customers:db.customers()});if(route==='/api/admin/approve')return reply(200,db.settle({id:p.id,cents:p.cents,currency:'USD',reference:p.reference,confirmed:p.confirmed}));if(route==='/api/admin/revoke')return reply(200,db.revoke(p.id,p.device||null));if(route==='/api/admin/devices')return reply(200,db.devices(p.id));}
   if(route==='/api/register')return reply(201,db.register(p.email,p.password));
   if(route==='/api/login')return reply(200,db.login(p.email,p.password));
   if(route==='/api/logout'){db.logout(token);return reply(200,{ok:true});}
   if(route==='/api/account')return reply(200,db.account(token));
   if(route==='/api/my-orders')return reply(200,db.customerOrders(token));
   if(route==='/api/request'){const {secret,...order}=db.customerOrder(p.plan,token);return reply(201,order);}
   if(route==='/api/my-activate'){if(!privatePem)return reply(503,{error:'Signing is not configured.'});return reply(200,db.customerActivate(p.id,token,p.device,privatePem));}
   if(route==='/api/order')return reply(201,db.create(p.plan));
   if(route==='/api/status')return reply(200,db.status(p.id,p.secret));
   if(!privatePem)return reply(503,{error:'Production signing is not configured.'});
   return reply(200,db.activate(p.id,p.secret,p.device,privatePem));
  }catch(e){return reply(400,{error:['Order or access code invalid.','Order not eligible for activation.','Activation limit reached.','Invalid paid plan.','Signing configuration and installation identity required.'].includes(e.message)?e.message:'Request rejected. Check the details.'});}
 });
}
if(require.main===module){process.umask(0o077);const file=process.env.VOZIK_COMMERCE_DB;if(!file)throw Error('Set VOZIK_COMMERCE_DB to a private database file.');const db=ledger(file);const privatePem=process.env.VOZIK_LICENSE_PRIVATE_KEY_FILE?fs.readFileSync(process.env.VOZIK_LICENSE_PRIVATE_KEY_FILE,'utf8'):null;const port=Number(process.env.PORT||8787);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port.');const adminToken=process.env.VOZIK_ADMIN_TOKEN_FILE?fs.readFileSync(process.env.VOZIK_ADMIN_TOKEN_FILE,'utf8').trim():null;const s=server({db,privatePem,adminToken});s.listen(port,'127.0.0.1',()=>console.log('Local preview only: http://127.0.0.1:'+port));process.on('SIGINT',()=>s.close(()=>{db.close();process.exit(0);}));}
module.exports={server};
