'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('meter',{onLevel:fn=>ipcRenderer.on('voice:level',(_,v)=>fn(v)),onPaused:fn=>ipcRenderer.on('voice:paused',(_,v)=>fn(v)),onStarted:fn=>ipcRenderer.on('voice:started',(_,v)=>fn(v)),action:a=>ipcRenderer.invoke('voice:island-action',a)});
