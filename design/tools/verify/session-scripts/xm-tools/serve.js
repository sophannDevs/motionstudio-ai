const http=require('http'),fs=require('fs'),path=require('path');const dir=__dirname;
http.createServer((q,s)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(dir)||!fs.existsSync(f)){s.writeHead(404);s.end();return;}s.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});s.end(fs.readFileSync(f));}).listen(5717,'127.0.0.1');
