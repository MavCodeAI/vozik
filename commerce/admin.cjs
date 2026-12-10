'use strict';
// Run on the private operator host only. Never expose these commands through the web server.
const fs=require('node:fs'),path=require('node:path'),{generateKeyPairSync}=require('node:crypto'),{ledger}=require('./ledger.cjs');
process.umask(0o077);
const [cmd,...args]=process.argv.slice(2);
try{
 if(cmd==='keygen'){if(args.length!==2)throw Error('Usage: keygen PRIVATE_PATH PUBLIC_PATH');const [priv,pub]=args;if(path.resolve(priv)===path.resolve(pub))throw Error('Use distinct paths.');const keys=generateKeyPairSync('ed25519',{privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});fs.writeFileSync(priv,keys.privateKey,{mode:0o600,flag:'wx'});fs.writeFileSync(pub,keys.publicKey,{mode:0o644,flag:'wx'});console.log('Key files created. Keep the private key off the client and out of Git.');}
 else {const file=process.env.VOZIK_COMMERCE_DB;if(!file)throw Error('Set VOZIK_COMMERCE_DB to a private database path.');const l=ledger(file);try{let result;if(cmd==='list')result=l.list();else if(cmd==='settle'&&args.length===5&&args[4]==='--verified')result=l.settle({id:args[0],cents:Number(args[1]),currency:args[2],reference:args[3],confirmed:true});else if(cmd==='refund'&&args.length===2&&args[1]==='--recorded')result=l.refund(args[0]);else throw Error('Commands: list | settle ORDER CENTS USD VERIFIED_REFERENCE --verified | refund ORDER --recorded');console.log(JSON.stringify(result,null,2));}finally{l.close();}}
}catch(e){console.error(e.message);process.exitCode=1;}
