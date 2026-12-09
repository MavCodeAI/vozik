'use strict';
const path=require('node:path'),fs=require('node:fs');
function legacyUserData(app,exists=fs.existsSync){
 const current=app.getPath('userData'),base=app.getPath('appData');
 const hasData=p=>['dashboard.json','dictionary.json','shortcuts.json','voice-commands.json'].some(name=>exists(path.join(p,name)));
 if(hasData(current))return current;
 for(const name of ['Voizy Pro','voizy-pro']){const old=path.join(base,name);if(hasData(old))return old;}return current;
}
module.exports={legacyUserData};
