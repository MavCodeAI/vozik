'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {ledger}=require('./ledger.cjs'),{PLANS}=require('../src/license.cjs');
const STATIC=Object.freeze({'/':['site.html','text/html; charset=utf-8'],'/site.css':['site.css','text/css; charset=utf-8'],'/portal.js':['portal.js','text/javascript; charset=utf-8']});
function server({db,privatePem=null}){
 const rate=new Map();let requests=0,windowAt=Date.now();
 return http.createServer(async(req,res)=>{
  const origin='http://127.0.0.1:'+req.socket.localPort;
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  const reply=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  if(req.headers.host!=='127.0.0.1:'+req.socket.localPort||req.headers.origin&&req.headers.origin!==origin)return reply(403,{error:'Local portal only.'});
  const route=req.url;if(req.method==='GET'&&Object.hasOwn(STATIC,route)){const [name,mime]=STATIC[route];res.writeHead(200,{'Content-Type':mime});return res.end(fs.readFileSync(path.join(__dirname,name)));}
  if(req.method==='GET'&&route==='/api/plans')return reply(200,{mode:'local-preview',checkout:false,plans:PLANS,signingConfigured:!!privatePem});
  if(req.method!=='POST'||!['/api/order','/api/status','/api/activate'].includes(route))return reply(404,{error:'Not found.'});
  if(req.headers['content-type']!=='application/json')return reply(415,{error:'JSON required.'});
  if(Date.now()-windowAt>=60000){windowAt=Date.now();requests=0;rate.clear();}
  if(++requests>90)return reply(429,{error:'Wait before retrying.'});
  if(route==='/api/order'){const n=rate.get('orders')||0;if(n>=10)return reply(429,{error:'Too many order requests.'});rate.set('orders',n+1);}
  try{let size=0,body='';for await(const chunk of req){size+=chunk.length;if(size>8192){reply(413,{error:'Request too large.'});return;}body+=chunk.toString('utf8');}const p=JSON.parse(body);if(!p||typeof p!=='object')throw Error();
   if(route==='/api/order')return reply(201,db.create(p.plan));
   if(route==='/api/status')return reply(200,db.status(p.id,p.secret));
   if(!privatePem)return reply(503,{error:'Production signing is not configured.'});
   return reply(200,db.activate(p.id,p.secret,p.device,privatePem));
  }catch(e){return reply(400,{error:['Order or access code invalid.','Order not eligible for activation.','Activation limit reached.','Invalid paid plan.','Signing configuration and installation identity required.'].includes(e.message)?e.message:'Request rejected. Check the details.'});}
 });
}
if(require.main===module){process.umask(0o077);const file=process.env.VOZIK_COMMERCE_DB;if(!file)throw Error('Set VOZIK_COMMERCE_DB to a private database file.');const db=ledger(file);const privatePem=process.env.VOZIK_LICENSE_PRIVATE_KEY_FILE?fs.readFileSync(process.env.VOZIK_LICENSE_PRIVATE_KEY_FILE,'utf8'):null;const port=Number(process.env.PORT||8787);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port.');const s=server({db,privatePem});s.listen(port,'127.0.0.1',()=>console.log('Local preview only: http://127.0.0.1:'+port));process.on('SIGINT',()=>s.close(()=>{db.close();process.exit(0);}));}
module.exports={server};
