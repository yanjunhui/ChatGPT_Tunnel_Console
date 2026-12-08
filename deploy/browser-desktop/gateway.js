// Created by Yanjunhui
'use strict';
const http=require('node:http'), net=require('node:net'), fs=require('node:fs'), crypto=require('node:crypto');
const d=process.argv[2], sock=process.argv[3], duration=Number(process.argv[4]||30);
const lifetime=duration*60000, deadline=Date.now()+lifetime, pending=new Map();
const cookie='__Host-clouddev-handoff', index='/vnc.html?autoconnect=1&resize=scale&reconnect=0&path=websockify';
const allowed=/^\/(?:vnc\.html|(?:app|core|vendor)\/[-a-zA-Z0-9_./]+)$/;
const ext=new Set(['html','js','css','json','png','svg','woff','woff2','ico','cur','map','webp']);
const lookup=req=>/(?:^|;\s*)__Host-clouddev-handoff=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
function erase(key,row){
  pending.delete(key); try{fs.unlinkSync(d+'/codes/'+row.code);}catch{}
}
function state(label){fs.writeFileSync(d+'/status',label+'\n');}
function permitted(row){if(!row||row.used||Date.now()>=Math.min(row.expires,deadline))return false;
  try{return fs.readFileSync(d+'/approved','utf8').trim()===row.code;}catch{return false;}}
function reply(res,s,text,h={}){res.writeHead(s,{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',...h});res.end(text);}
let active=null;
const server=http.createServer((req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD')return reply(res,405,'Method not allowed');
  if(Date.now()>=deadline)return reply(res,410,'This session has expired.');
  let pathname; try { pathname=new URL(req.url,'http://localhost').pathname; }
  catch { return reply(res,400,'Invalid request target.'); }
  if(pathname==='/healthz')return reply(res,200,'tunnel-console-browser-desktop');
  const key=lookup(req);
  let row=pending.get(key);
  if(pathname==='/'){
    for(const [k,entry] of pending)if(!entry.used&&entry.expires<=Date.now())erase(k,entry);
    row=pending.get(key);
    if(permitted(row)&&!active)return reply(res,302,'',{location:index});
    if(!row||row.used){
      if(pending.size>=100)return reply(res,429,'Too many requests.');
      const newKey=crypto.randomBytes(32).toString('hex');
      const code=crypto.randomBytes(5).toString('hex').toUpperCase();
      row={code,expires:Math.min(Date.now()+120000,deadline),used:false};
      fs.writeFileSync(d+'/codes/'+code,String(row.expires),{flag:'wx'});
      pending.set(newKey,row);
      return page(res,row,newKey);
    }
    return page(res,row,key);
  }
  if(!(permitted(row)||(active&&active.key===key)))return reply(res,403,'Desktop handoff not approved.');
  if(!allowed.test(pathname)||pathname.includes('..')||!ext.has(pathname.split('.').at(-1)))return reply(res,404,'Not found.');
  const q=http.request({socketPath:sock,path:pathname,method:req.method},r=>{
    res.writeHead(r.statusCode,{'Content-Type':r.headers['content-type']||'application/octet-stream','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});r.pipe(res);
  });
  q.on('error',()=>reply(res,502,'Private desktop unavailable.'));q.end();
});
function page(res,row,key){
  const n=Math.max(0,Math.ceil((row.expires-Date.now())/1000));
  reply(res,200,'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="4"><title>cloud-dev 接管</title><main style="max-width:32em;margin:4em auto;padding:1em;font:18px system-ui"><h1>cloud-dev 临时入口</h1><p>将接管编号发给你自己的 ChatGPT 或 Codex 对话。请保持本页打开，放行后自动进入桌面。</p><h2 style="letter-spacing:.15em">'+row.code+'</h2><p>编号还可用约 '+n+' 秒，过期会自动更新。断开后请回到此入口取得新编号。</p></main></html>',{'Content-Type':'text/html; charset=utf-8','Set-Cookie':cookie+'='+key+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+Math.ceil((deadline-Date.now())/1000),'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"});
}
server.on('upgrade',(req,s,head)=>{
  const key=lookup(req),row=pending.get(key);
  let host; try { host=new URL(fs.readFileSync(d+'/url','utf8').trim()).host; } catch {}
  if(!host||req.headers.host!==host||active||!permitted(row)||req.url.split('?')[0]!=='/websockify'||req.headers.origin!=='https://'+host){s.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');return;}
  row.used=true; try{fs.unlinkSync(d+'/approved');fs.unlinkSync(d+'/codes/'+row.code);}catch{}
  active={key};state('connected');
  const peer=net.connect(sock,()=>{
    const headers=['Host: localhost','Connection: Upgrade','Upgrade: websocket'];
    for(const n of ['sec-websocket-key','sec-websocket-version','sec-websocket-protocol'])if(req.headers[n])headers.push(n+': '+req.headers[n]);
    peer.write('GET /websockify HTTP/1.1\r\n'+headers.join('\r\n')+'\r\n\r\n');
    if(head.length)peer.write(head);s.pipe(peer);peer.pipe(s);
  });
  s.on('error',()=>s.destroy());s.on('end',()=>s.destroy());
  peer.on('error',()=>s.destroy());peer.on('end',()=>s.destroy());peer.on('close',()=>s.destroy());
  s.on('close',()=>{peer.destroy();active=null;erase(key,row);state('disconnected');});
});
state('awaiting');
server.listen(0,'127.0.0.1',()=>fs.writeFileSync(d+'/gate-port',String(server.address().port)));
setTimeout(()=>process.exit(0),lifetime);
