'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomUUID,randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const {PLANS,DAY,uuid,issue}=require('../src/license.cjs');
const digest=t=>createHash('sha256').update(t).digest();
function ledger(file,{now=Date.now}={}){
 const db=new DatabaseSync(file);db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 db.exec(`CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, secret BLOB NOT NULL, plan TEXT NOT NULL, cents INTEGER NOT NULL, currency TEXT NOT NULL CHECK(currency='USD'), status TEXT NOT NULL CHECK(status IN ('pending','paid','refunded')), created INTEGER NOT NULL, paid INTEGER, payment_ref TEXT UNIQUE, expires INTEGER);
 CREATE TABLE IF NOT EXISTS activations(id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), device TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(order_id,device));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), event TEXT NOT NULL, at INTEGER NOT NULL);`);
 db.exec(`CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS customer_orders(order_id TEXT PRIMARY KEY REFERENCES orders(id),customer_id TEXT NOT NULL REFERENCES customers(id));
 CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES customers(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS revoked(order_id TEXT PRIMARY KEY REFERENCES orders(id),at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS revoked_devices(order_id TEXT NOT NULL REFERENCES orders(id),device TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(order_id,device));`);
 const get=id=>db.prepare('SELECT * FROM orders WHERE id=?').get(id);
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}};
 const audit=(id,event)=>db.prepare('INSERT INTO audit(order_id,event,at) VALUES(?,?,?)').run(id,event,now());
 const safe=r=>({id:r.id,plan:r.plan,cents:r.cents,currency:r.currency,status:r.status,expires:r.expires,seats:PLANS[r.plan].seats,revoked:!!db.prepare('SELECT 1 FROM revoked WHERE order_id=?').get(r.id),used:db.prepare('SELECT COUNT(*) AS n FROM activations a WHERE order_id=? AND NOT EXISTS (SELECT 1 FROM revoked_devices d WHERE d.order_id=a.order_id AND d.device=a.device)').get(r.id).n});
 function authorized(id,secret){const r=uuid(id)&&get(id);if(!r||typeof secret!=='string'||secret.length!==43||!timingSafeEqual(Buffer.from(r.secret),digest(secret)))throw Error('Order or access code invalid.');return r;}
 const {scryptSync}=require('node:crypto');
 const emailOf=e=>{if(typeof e!=='string'||e.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(e))throw Error('Invalid account details.');return e.trim().toLowerCase();};
 const passwordOf=p=>{if(typeof p!=='string'||p.length<12||p.length>128)throw Error('Invalid account details.');return p;};
 const account=token=>{if(typeof token!=='string'||token.length!==43)throw Error('Sign in first.');const r=db.prepare('SELECT c.id,c.email FROM sessions s JOIN customers c ON c.id=s.customer_id WHERE s.digest=? AND s.expires>?').get(digest(token).toString('hex'),now());if(!r)throw Error('Sign in first.');return r;};
 const session=id=>{const token=randomBytes(32).toString('base64url');db.prepare('DELETE FROM sessions WHERE expires<=?').run(now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token).toString('hex'),id,now()+8*3600000);return token;};
 const owner=(id,token)=>{const c=account(token);if(!db.prepare('SELECT 1 FROM customer_orders WHERE order_id=? AND customer_id=?').get(id,c.id))throw Error('Order unavailable.');return c;};
 const api={
  register(email,password){email=emailOf(email);password=passwordOf(password);const id=randomUUID(),salt=randomBytes(16).toString('hex'),hash=scryptSync(password,salt,64).toString('hex');return transaction(()=>{db.prepare('INSERT INTO customers VALUES(?,?,?,?)').run(id,email,salt+':'+hash,now());return {id,email,token:session(id)};});},
  login(email,password){email=emailOf(email);password=passwordOf(password);const c=db.prepare('SELECT * FROM customers WHERE email=?').get(email);const [salt,hash]=(c?.password||'00000000000000000000000000000000:'+ '0'.repeat(128)).split(':');const actual=scryptSync(password,salt,64);if(!c||!timingSafeEqual(actual,Buffer.from(hash,'hex')))throw Error('Invalid account details.');return {id:c.id,email:c.email,token:session(c.id)};},
  logout(token){if(typeof token==='string')db.prepare('DELETE FROM sessions WHERE digest=?').run(digest(token).toString('hex'));},
  account,
  customerOrders(token){const c=account(token);return db.prepare('SELECT o.* FROM orders o JOIN customer_orders co ON co.order_id=o.id WHERE co.customer_id=? ORDER BY created DESC LIMIT 500').all(c.id).map(safe);},
  customerOrder(plan,token){const c=account(token);return api.create(plan,c.id);},
  customerActivate(id,token,device,privatePem){owner(id,token);return api.activate(id,null,device,privatePem,true);},
  revoke(id,device=null){return transaction(()=>{const r=get(id);if(!r||r.status!=='paid')throw Error('Paid order required.');if(device){if(!uuid(device)||!db.prepare('SELECT 1 FROM activations WHERE order_id=? AND device=?').get(id,device))throw Error('Activation unavailable.');db.prepare('INSERT OR IGNORE INTO revoked_devices VALUES(?,?,?)').run(id,device,now());}else db.prepare('INSERT OR IGNORE INTO revoked VALUES(?,?)').run(id,now());audit(id,device?'device_revoked':'license_revoked');return safe(get(id));});},
  devices(id){return db.prepare('SELECT a.device,a.created, EXISTS(SELECT 1 FROM revoked_devices d WHERE d.order_id=a.order_id AND d.device=a.device) AS revoked FROM activations a WHERE order_id=?').all(id);},
  customers(){return db.prepare('SELECT id,email,created FROM customers ORDER BY created DESC LIMIT 500').all();},
  create(plan,customerId=null){if(!Object.hasOwn(PLANS,plan)||plan==='free')throw Error('Invalid paid plan.');return transaction(()=>{const id=randomUUID(),secret=randomBytes(32).toString('base64url');db.prepare("INSERT INTO orders(id,secret,plan,cents,currency,status,created) VALUES(?,?,?,?, 'USD','pending',?)").run(id,digest(secret),plan,PLANS[plan].cents,now());if(customerId)db.prepare('INSERT INTO customer_orders VALUES(?,?)').run(id,customerId);audit(id,'order_requested');return {...safe(get(id)),secret};});},
  status:(id,secret)=>safe(authorized(id,secret)),
  settle({id,cents,currency,reference,confirmed}){if(confirmed!==true||!uuid(id)||!Number.isInteger(cents)||currency!=='USD'||typeof reference!=='string'||!/^[A-Za-z0-9._:-]{8,128}$/.test(reference))throw Error('Verified settlement details required.');return transaction(()=>{const r=get(id);if(!r||r.status!=='pending'||r.cents!==cents)throw Error('Pending order or amount mismatch.');if(r.plan==='early'&&db.prepare("SELECT COUNT(*) n FROM orders WHERE plan='early' AND payment_ref IS NOT NULL").get().n>=PLANS.early.limit)throw Error('Early access allocation exhausted.');const at=now(),expires=r.plan==='business'?at+365*DAY:null;db.prepare("UPDATE orders SET status='paid',paid=?,payment_ref=?,expires=? WHERE id=?").run(at,reference,expires,id);audit(id,'operator_verified_settlement');return safe(get(id));});},
  activate(id,secret,device,privatePem,owned=false){if(!uuid(device)||!privatePem)throw Error('Signing configuration and installation identity required.');return transaction(()=>{const r=owned?get(id):authorized(id,secret);if(!r||db.prepare('SELECT 1 FROM revoked WHERE order_id=?').get(id)||db.prepare('SELECT 1 FROM revoked_devices WHERE order_id=? AND device=?').get(id,device))throw Error('License revoked.');if(r.status!=='paid'||r.expires!==null&&r.expires<=now())throw Error('Order not eligible for activation.');let a=db.prepare('SELECT * FROM activations WHERE order_id=? AND device=?').get(id,device);if(!a){if(safe(r).used>=PLANS[r.plan].seats)throw Error('Activation limit reached.');a={id:randomUUID(),created:now()};db.prepare('INSERT INTO activations(id,order_id,device,created) VALUES(?,?,?,?)').run(a.id,id,device,a.created);audit(id,'activation_issued');}return {token:issue({v:owned?2:1,product:'Vozik',order:id,activation:a.id,device,plan:r.plan,major:owned?2:1,issued:owned?now():a.created,expires:r.expires,...(owned?{leaseUntil:Math.min(now()+7*DAY,r.expires??Infinity)}:{})},privatePem),order:safe(r)};});},
  refund(id){return transaction(()=>{const r=get(id);if(!r||r.status!=='paid')throw Error('Paid order required.');db.prepare("UPDATE orders SET status='refunded' WHERE id=?").run(id);audit(id,'operator_recorded_refund');return safe(get(id));});},
  list:()=>db.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 500').all().map(safe),close:()=>db.close()
 };return api;
}
module.exports={ledger};
