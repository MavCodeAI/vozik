'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('meter',{onLocale:fn=>ipcRenderer.on('voice:island-locale',(_,v)=>fn(v)),onPreview:fn=>ipcRenderer.on('voice:island-preview',(_,v)=>fn(v)),onPhase:fn=>ipcRenderer.on('voice:island-phase',(_,v)=>fn(v)),onLevel:fn=>ipcRenderer.on('voice:level',(_,v)=>fn(v)),onPaused:fn=>ipcRenderer.on('voice:paused',(_,v)=>fn(v)),onStarted:fn=>ipcRenderer.on('voice:started',(_,v)=>fn(v)),action:a=>ipcRenderer.invoke('voice:island-action',a)});
