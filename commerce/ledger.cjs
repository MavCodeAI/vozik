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
 const get=id=>db.prepare('SELECT * FROM orders WHERE id=?').get(id);
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v;}catch(e){db.exec('ROLLBACK');throw e;}};
 const audit=(id,event)=>db.prepare('INSERT INTO audit(order_id,event,at) VALUES(?,?,?)').run(id,event,now());
 const safe=r=>({id:r.id,plan:r.plan,cents:r.cents,currency:r.currency,status:r.status,expires:r.expires,seats:PLANS[r.plan].seats,used:db.prepare('SELECT COUNT(*) AS n FROM activations WHERE order_id=?').get(r.id).n});
 function authorized(id,secret){const r=uuid(id)&&get(id);if(!r||typeof secret!=='string'||secret.length!==43||!timingSafeEqual(Buffer.from(r.secret),digest(secret)))throw Error('Order or access code invalid.');return r;}
 return {
  create(plan){if(!Object.hasOwn(PLANS,plan)||plan==='free')throw Error('Invalid paid plan.');return transaction(()=>{const id=randomUUID(),secret=randomBytes(32).toString('base64url');db.prepare("INSERT INTO orders(id,secret,plan,cents,currency,status,created) VALUES(?,?,?,?, 'USD','pending',?)").run(id,digest(secret),plan,PLANS[plan].cents,now());audit(id,'order_requested');return {...safe(get(id)),secret};});},
  status:(id,secret)=>safe(authorized(id,secret)),
  settle({id,cents,currency,reference,confirmed}){if(confirmed!==true||!uuid(id)||!Number.isInteger(cents)||currency!=='USD'||typeof reference!=='string'||!/^[A-Za-z0-9._:-]{8,128}$/.test(reference))throw Error('Verified settlement details required.');return transaction(()=>{const r=get(id);if(!r||r.status!=='pending'||r.cents!==cents)throw Error('Pending order or amount mismatch.');if(r.plan==='early'&&db.prepare("SELECT COUNT(*) n FROM orders WHERE plan='early' AND payment_ref IS NOT NULL").get().n>=PLANS.early.limit)throw Error('Early access allocation exhausted.');const at=now(),expires=r.plan==='business'?at+365*DAY:null;db.prepare("UPDATE orders SET status='paid',paid=?,payment_ref=?,expires=? WHERE id=?").run(at,reference,expires,id);audit(id,'operator_verified_settlement');return safe(get(id));});},
  activate(id,secret,device,privatePem){if(!uuid(device)||!privatePem)throw Error('Signing configuration and installation identity required.');return transaction(()=>{const r=authorized(id,secret);if(r.status!=='paid'||r.expires!==null&&r.expires<=now())throw Error('Order not eligible for activation.');let a=db.prepare('SELECT * FROM activations WHERE order_id=? AND device=?').get(id,device);if(!a){if(safe(r).used>=PLANS[r.plan].seats)throw Error('Activation limit reached.');a={id:randomUUID(),created:now()};db.prepare('INSERT INTO activations(id,order_id,device,created) VALUES(?,?,?,?)').run(a.id,id,device,a.created);audit(id,'activation_issued');}return {token:issue({v:1,product:'Vozik',order:id,activation:a.id,device,plan:r.plan,major:1,issued:a.created,expires:r.expires},privatePem),order:safe(r)};});},
  refund(id){return transaction(()=>{const r=get(id);if(!r||r.status!=='paid')throw Error('Paid order required.');db.prepare("UPDATE orders SET status='refunded' WHERE id=?").run(id);audit(id,'operator_recorded_refund');return safe(get(id));});},
  list:()=>db.prepare('SELECT * FROM orders ORDER BY created DESC LIMIT 500').all().map(safe),close:()=>db.close()
 };
}
module.exports={ledger};
