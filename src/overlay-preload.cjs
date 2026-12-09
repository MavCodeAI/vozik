'use strict';
const {contextBridge,ipcRenderer}=require('electron');contextBridge.exposeInMainWorld('meter',{onLevel:fn=>ipcRenderer.on('voice:level',(_,v)=>fn(v))});
