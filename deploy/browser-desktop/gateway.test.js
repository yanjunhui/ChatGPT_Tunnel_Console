// Created by Yanjunhui
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const net=require('node:net');
const {once}=require('node:events');
const {spawn}=require('node:child_process');

const host='test-browser-handoff.trycloudflare.com';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function eventually(f){
  for(let i=0;i<100;i++){const v=await f();if(v)return v;await sleep(25);}
  throw Error('test state did not converge');
}
function request(port,url,cookie){
  return new Promise((resolve,reject)=>{
    const req=http.get({host:'127.0.0.1',port,path:url,headers:{Host:host,Cookie:cookie||''}},res=>{
      res.setEncoding('utf8');let body='';
      res.on('data',c=>body+=c);
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
    });req.on('error',reject);
  });
}
async function ws(port,cookie,origin='https://'+host){
  const socket=net.connect(port,'127.0.0.1');
  await once(socket,'connect');
  const received=once(socket,'data');
  socket.write(['GET /websockify HTTP/1.1','Host: '+host,'Origin: '+origin,'Cookie: '+cookie,
    'Connection: Upgrade','Upgrade: websocket','Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==','Sec-WebSocket-Version: 13','',''].join('\r\n'));
  const [data]=await received;
  return [socket,data.toString()];
}
async function browser(port,cookie){
  const r=await request(port,'/',cookie);
  return [r.headers['set-cookie'][0].split(';')[0],r.body.match(/<h2[^>]*>([0-9A-F]{10})/)[1]];
}

test('browser isolation, pending TTL, one approved WebSocket, reconnect requires new code', {timeout:12000},async()=>{
  const d=await fs.mkdtemp(path.join(os.tmpdir(),'tc-gateway-'));
  const sock=path.join(d,'backend');
  const peers=new Set();
  const backend=http.createServer((req,res)=>res.end('private desktop mock'));
  backend.on('upgrade',(_req,s)=>{
    peers.add(s);s.on('close',()=>peers.delete(s));
    s.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');
  });
  await fs.mkdir(path.join(d,'codes'));
  await fs.writeFile(path.join(d,'url'),'https://'+host);
  backend.listen(sock);await once(backend,'listening');
  const child=spawn(process.execPath,[path.join(__dirname,'gateway.js'),d,sock,'3'],{stdio:'ignore'});
  try{
    const port=Number(await eventually(()=>fs.readFile(path.join(d,'gate-port'),'utf8').catch(()=>null)));
    const [a,codeA]=await browser(port),[b,codeB]=await browser(port);
    assert.notEqual(codeA,codeB);
    assert.equal((await request(port,'/vnc.html',a)).status,403);
    const limit=Number(await fs.readFile(path.join(d,'codes',codeA),'utf8'))-Date.now();
    assert.ok(limit>0&&limit<=120000);
    await fs.writeFile(path.join(d,'approved'),codeA);
    assert.equal((await request(port,'/',a)).status,302);
    assert.equal((await request(port,'/vnc.html',a)).status,200);
    assert.equal((await request(port,'/vnc.html',b)).status,403);
    for(const [cookie,origin] of [[b,'https://'+host],[a,'https://foreign.example']]){
      const [bad,reply]=await ws(port,cookie,origin);
      assert.match(reply,/403 Forbidden/);bad.destroy();
    }
    const [first,reply]=await ws(port,a);assert.match(reply,/101 Switching/);
    const [reuse,refused]=await ws(port,a);assert.match(refused,/403 Forbidden/);reuse.destroy();first.destroy();
    await eventually(async()=> (await fs.readFile(path.join(d,'status'),'utf8')).trim()==='disconnected');
    assert.equal((await request(port,'/vnc.html',a)).status,403);
    const [newCookie,newCode]=await browser(port,a);
    assert.notEqual(newCookie,a);assert.notEqual(newCode,codeA);
  } finally {
    const exited=once(child,'exit');child.kill();await exited;
    for(const peer of peers)peer.destroy();
    await new Promise(resolve=>backend.close(resolve));
    await fs.rm(d,{recursive:true,force:true});
  }
});
