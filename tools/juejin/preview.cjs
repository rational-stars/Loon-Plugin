// 只向本机提供固定的候选插件和脚本，不能浏览仓库或提交参数。
const fs = require("node:fs");
const http = require("node:http");
const root = __dirname + "/../../juejin/";
const url = "http://127.0.0.1:49864";
const script = fs.readFileSync(root+"juejin.js");
const plugin = fs.readFileSync(root+"juejin.plugin","utf8").replace(
  "https://raw.githubusercontent.com/rational-stars/Loon-Plugin/main/juejin/juejin.js?v=2",url+"/juejin.js");
if (!plugin.includes(url+"/juejin.js")) throw Error("脚本路径未匹配");
const link = "loon://import?plugin="+encodeURIComponent(url+"/juejin.plugin");
const server = http.createServer((req,res)=>{
  res.setHeader("Cache-Control","no-store");
  if(req.headers.host!=="127.0.0.1:49864" || req.method!=="GET") return res.writeHead(403).end();
  if(req.url==="/") return res.writeHead(200,{"Content-Type":"text/html;charset=utf-8"})
    .end('<meta name="viewport" content="width=device-width"><h2>掘金 · Mac 本机预览</h2><a href="'+link+'">导入 Loon 测试版</a><p>默认只查询。请勿与正式版同时运行。</p>');
  res.setHeader("Content-Type","text/plain;charset=utf-8");
  if(req.url==="/juejin.plugin") return res.end(plugin);
  if(req.url==="/juejin.js") return res.end(script);
  res.writeHead(404).end();
});
server.listen(49864,"127.0.0.1",()=>console.log(url));
