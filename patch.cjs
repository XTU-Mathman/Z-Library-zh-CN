'use strict';
// Z-Library 3.3.3.91 local Chinese UI patch (no network access).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const os = require('node:os');
const ORIGINAL='5447289b0b1e1ea7bcf332ab31285f49d2f413850527415db6d86382e43cfb7b';
const LEGACY='e528356eed74d34bd60d77bc1530777238e0eeb572a332344afa37009584cf74';
const RENDERER='dist/assets/index-BiX5_ZCP.js';
const MAIN='dist-electron/main.js';
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const display={
 'Reload':'重新加载','Can’t reach the Internet. Check your connection and try again':'无法连接互联网，请检查网络连接后重试。',
 'Fast':'速度快','Balanced':'均衡','Reliable':'可靠','Settings':'设置','Network changes take effect once the app has been restarted':'网络设置将在应用重启后生效。',
 'Restart':'立即重启','Save Logs':'保存日志','New update is available!':'发现新版本！','Download':'下载','Update later...':'稍后更新…',
 'Update is ready to install!':'更新已准备就绪！','Restart later...':'稍后重启…','Downloading...':'正在下载…','Loading':'正在加载',
 'Cannot preview':'无法预览','Pick request to open network viewer':'选择请求以打开网络查看器','Both':'两者','Network':'网络','Viewer':'查看器','Default':'默认',
 'Open DevTools':'打开开发者工具','Admin tools':'管理工具','Login':'登录','Tabs':'标签页','Unable to load this tab':'无法加载此标签页',
 'Error':'错误','Surf a little and you\'ll see opened tabs here!':'浏览内容后，已打开的标签页将显示在此处。','Donate':'捐助',
 'Telegram Bot':'Telegram 机器人','Change mode':'切换主题','Notifications':'通知','Loading...':'正在加载…','Upgrade':'升级',
 'UI Size:':'界面缩放：','Downloads path:':'下载路径：','Downloads':'下载管理','Your downloads will apear here':'下载记录将显示在此处。',
 'Are you sure you want to exit the app?':'确定退出应用程序吗？',"Don't ask anymore":'不再提示','Exit':'退出','Stay in app':'继续使用',
 "What's new?":'更新内容','LibTalks — Community Forum':'LibTalks — 社区论坛',
 '30 seconds':'30 秒','2 minutes':'2 分钟','Clearnet':'直连网络（Clearnet）','Vless':'VLESS','Tor':'Tor',
};
const labels = {'Choose Automatically':'自动选择','Go back':'返回','Jump forward':'前进','Update page':'刷新页面','Save tabs':'保留标签页','Show close modal':'退出时确认'};
const titles = {'Connecting via Clearnet':'正在通过直连网络连接','Connecting via TOR':'正在通过 Tor 网络连接','Connecting via VLESS':'正在通过 VLESS 连接','Connection':'网络连接','Hot Key':'快捷键','Projects':'项目','Social Media':'社交媒体','Tweaks':'其他设置'};
const messages = {
 'Looking for the best way to reach the library...':'正在寻找可用连接方式…',
 'Searching for the best regional domain for you. Get comfortable — this can take up to ':'正在寻找适合当前地区的域名，预计最多需要 ',
 'Connecting via TOR network.':'正在通过 Tor 网络连接。',
 'Grab a cup of tea, we are at':'请稍候，当前进度为',
 "Clearnet couldn't connect, switching to the TOR network.":'直连网络连接失败，正在切换至 Tor 网络。',
 'Connection to Z-Library failed! Please send the logs to':'连接 Z-Library 失败！请将日志发送至',
 'Incorrect email or password':'邮箱地址或密码不正确','Unknown error':'未知错误','Unknown message':'未知消息'
};
function parse(buf){
  if(buf.readUInt32LE(0)!==4)throw Error('Unsupported ASAR header');
  const base=8+buf.readUInt32LE(4), len=buf.readUInt32LE(12);
  const tree=JSON.parse(buf.subarray(16,16+len).toString('utf8'));
  const entries=new Map();
  function walk(node, prefix=''){for(const [name,v] of Object.entries(node.files||{})){
    const p=prefix+name;if(v.files)walk(v,p+'/');else entries.set(p,v);
  }}
  walk(tree);return {tree,entries,base,buf};
}
function content(a,p){
 const f=a.entries.get(p);if(!f || f.unpacked || f.offset===undefined)throw Error('Missing '+p);
 return a.buf.subarray(a.base+Number(f.offset),a.base+Number(f.offset)+f.size);
}
function rewrite(original){
 const a=parse(original);let count=0;const counts={};
 const change=(s,from,to,required=true)=>{
   const n=s.split(from).length-1;if(!n){if(required)throw Error('Expected UI text not found: '+from);return s;}
   count+=n;counts[from]=n;return s.split(from).join(to);
 };
 let renderer=content(a,RENDERER).toString('utf8');
 // Limit replacements to explicit presentation properties, not protocol values or comparisons.
 for(const [k,v] of Object.entries(display))renderer=change(renderer,'children:'+JSON.stringify(k),'children:'+JSON.stringify(v),false);
 for(const [k,v] of Object.entries(labels))renderer=change(renderer,'label:'+JSON.stringify(k),'label:'+JSON.stringify(v));
 for(const [k,v] of Object.entries(titles))renderer=change(renderer,'title:'+JSON.stringify(k),'title:'+JSON.stringify(v));
 for(const [k,v] of Object.entries(messages)){
   // These sentences are displayed directly or stored as local user-facing error messages.
   if(k==='Incorrect email or password'||k==='Unknown error'||k==='Unknown message'){
     // Only assignments to the existing error setters; comparison keys stay unmodified.
     for(const setter of ['f','h'])renderer=change(renderer,setter+'('+JSON.stringify(k)+')',setter+'('+JSON.stringify(v)+')',false);
   } else renderer=change(renderer,JSON.stringify(k),JSON.stringify(v));
 }
 for(const [k,v] of Object.entries({'Blog':'博客','Help Center':'帮助中心'}))renderer=change(renderer,JSON.stringify(k)+']})',JSON.stringify(v)+']})');
 renderer=change(renderer,'children:n<150?"My Library"','children:n<150?"我的书库"');
 renderer=change(renderer,'document.title="Error"','document.title="错误"');
 renderer=change(renderer,'alt:"Close Button"','alt:"关闭按钮"');
 renderer=change(renderer,'alt:"loading spinner"','alt:"正在加载"');
 renderer=change(renderer,'zh:Wk},lng:"en"','zh:Wk},lng:"zh"');
 // v0.2.0: override only local Chinese translations and explicit UI presentation fields.
 const zhOverrides={Email:'电子邮箱','Establishing connection':'正在建立连接',Back:'返回',
   'Already have an account?':'已有账号？','Confirm and Create account':'确认并创建账号',
   'Confirm your email address':'确认电子邮箱地址','Create an Account':'创建账号',
   'Create an account to convert and send books to other platforms, save to favorites and booklists, and more':'创建账号后，你可以转换并发送图书至其他平台、收藏图书、创建书单等。',
   'Don’t have an account?':'还没有账号？',
   'Enter the code we sent to your email <b>%s</b>':'请输入发送至电子邮箱 <1>{{email}}</1> 的验证码',
   'Resend code':'重新发送验证码','Restore access to your account':'找回账号','Restore Access':'找回账号',
   'By registering, you agree to our %sTerms of Service%s':'注册即表示你同意我们的 <1>{{TOS}}</1>'};
 const overrides=Object.entries(zhOverrides).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',');
 renderer=change(renderer,'Wk={translation:Xk}','Wk={translation:{...Xk,'+overrides+'}}');
 for(const [from,to] of [
   ['buttonLabel:"Confirm and Create account"','buttonLabel:"确认并创建账号"'],
   ['buttonLabel:"Log In"','buttonLabel:"登录"'],
   ['"aria-label":"Please enter OTP character ".concat(X+1)','"aria-label":"请输入验证码第 ".concat(X+1," 位")'],
   ['alt:"Image"','alt:"图片"'],
   ['children:"(Opened)"','children:"（已打开）"'],
   ['UO={label:"Tooltip"','UO={label:"提示"']
 ]) renderer=change(renderer,from,to);
 let main=content(a,MAIN).toString('utf8');
 for(const [k,v] of Object.entries({'Library':'图书库','Edit':'编辑','Navigation':'导航'}))main=change(main,"label: '"+k+"'","label: '"+v+"'");
 for(const [k,v] of Object.entries({'Help':'帮助','Go back':'返回','Jump forward':'前进','Refresh':'刷新','Open Loading Window':'打开加载窗口'}))main=change(main,'label: '+JSON.stringify(k),'label: '+JSON.stringify(v));
 for(const [k,v] of Object.entries({'copy':'复制','paste':'粘贴','cut':'剪切','selectAll':'全选'}))main=change(main,'{ role: "'+k+'" }','{ role: "'+k+'", label: "'+v+'" }');
 main=change(main,'title: "Unable to save"','title: "无法保存"');
 main=change(main,'message: "Unable to save file in this directory"','message: "无法在此目录保存文件"');
 main=change(main,'detail: `Saved in ${path} instead`','detail: `已改为保存至 ${path}`');
 main=change(main,'buttons: ["OK", "Show in folder"]','buttons: ["确定", "在文件夹中显示"]');
 main=change(main,"title: 'Logs Export'","title: '导出日志'");
 main=change(main,"buttonLabel: 'Save'","buttonLabel: '保存'");
 main=change(main,'title: "Debugger"','title: "调试器"');
 const replacements=new Map([[RENDERER,Buffer.from(renderer)],[MAIN,Buffer.from(main)]]);
 // Replace only these two file segments, keeping other original bytes, unpacked flags, and metadata.
 const modified=[...replacements].map(([p,data])=>({p,data,f:a.entries.get(p),oldOffset:Number(a.entries.get(p).offset),oldSize:a.entries.get(p).size})).sort((x,y)=>x.oldOffset-y.oldOffset);
 let chunks=[],cursor=0;
 for(const m of modified){
    chunks.push(original.subarray(a.base+cursor,a.base+m.oldOffset),m.data);
    cursor=m.oldOffset+m.oldSize;
 }
 chunks.push(original.subarray(a.base+cursor));
 for(const [p,f] of a.entries){
   if(f.offset===undefined || f.unpacked)continue;
   const off=Number(f.offset);
   f.offset=String(off+modified.filter(m=>m.oldOffset<off).reduce((d,m)=>d+m.data.length-m.oldSize,0));
   const data=replacements.get(p);if(!data)continue;
   f.size=data.length;
   if(f.integrity){
      if(f.integrity.algorithm!=='SHA256')throw Error('Unsupported integrity algorithm');
      f.integrity.hash=sha(data);const block=f.integrity.blockSize, hashes=[];
      for(let start=0;start<data.length;start+=block)hashes.push(sha(data.subarray(start,start+block)));
      f.integrity.blocks=hashes;
   }
 }
 const json=Buffer.from(JSON.stringify(a.tree),'utf8');
 const aligned=(json.length+3)&~3, h=Buffer.alloc(16+aligned);
 h.writeUInt32LE(4,0);h.writeUInt32LE(8+aligned,4);h.writeUInt32LE(4+aligned,8);h.writeUInt32LE(json.length,12);json.copy(h,16);
 const result=Buffer.concat([h,...chunks]);
 // Verify each packed file byte-for-byte, plus changed file hashes, and syntax.
 const z=parse(result), before=parse(original);
 let verified=0;
 for(const [p,f] of before.entries){
   if(f.offset===undefined||f.unpacked)continue;
   const expected=replacements.get(p)||content(before,p),actual=content(z,p);
   if(!expected.equals(actual))throw Error('File verification failed: '+p);
   if(replacements.has(p)&&z.entries.get(p).integrity?.hash!==sha(actual))throw Error('Integrity verification failed: '+p);
   verified++;
 }
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'zlib-zh-syntax-'));
 try{
    for(const [p,data] of replacements){
      const fp=path.join(temp,path.basename(p)+'.mjs');fs.writeFileSync(fp,data);
      cp.execFileSync(process.execPath,['--check',fp],{stdio:'pipe'});
    }
 }finally{for(const f of fs.readdirSync(temp))fs.unlinkSync(path.join(temp,f));fs.rmdirSync(temp);}
 console.log('Translated occurrences:',count,'; verified packed entries:',verified,'; syntax checks passed.');
 return result;
}
function ensureClosed(){
 const output=cp.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','if (Get-Process -Name Z-Library -ErrorAction SilentlyContinue) { Write-Output "RUNNING" } else { Write-Output "CLOSED" }'],{encoding:'utf8'});
 if(output.trim()!=='CLOSED')throw Error('Close the Z-Library application completely before modifying its installation.');
}
function run(){
 const mode=process.argv[2]||'build';
 const app=process.argv[3]||path.join(process.env.LOCALAPPDATA,'Programs','Z-Library');
 const archive=path.join(app,'resources','app.asar');
 const backup=archive+'.zh-original-3.3.3.91';
 if(mode==='build'){
   const source=fs.readFileSync(archive);if(sha(source)!==ORIGINAL)throw Error('Version/hash mismatch: this patch is only for the inspected original 3.3.3.91 build.');
   const result=rewrite(source);
   const out=path.resolve(process.argv[4]||'app.zh-CN.asar');fs.writeFileSync(out,result,{flag:'wx'});
   console.log('Output:',out,'SHA256:',sha(result));return;
 }
 if(!['install','restore','status'].includes(mode))throw Error('Use build, install, restore, or status.');
 if(mode==='status'){console.log('Current SHA256:',sha(fs.readFileSync(archive)));console.log('Backup exists:',fs.existsSync(backup));return;}
 ensureClosed();
 if(mode==='install'){
   const installed=fs.readFileSync(archive), installedHash=sha(installed);
   if(fs.existsSync(backup)&&sha(fs.readFileSync(backup))!==ORIGINAL)throw Error('Existing backup is not the expected original; no changes made.');
   const source=installedHash===ORIGINAL?installed:fs.existsSync(backup)?fs.readFileSync(backup):null;
   if(!source||sha(source)!==ORIGINAL)throw Error('No verified original archive available; no changes made.');
   const result=rewrite(source);
   if(installedHash===sha(result)){console.log('v0.2.0 already installed. No changes made.');return;}
   if(![ORIGINAL,LEGACY].includes(installedHash))throw Error('Unknown or updated installed archive; no changes made.');
   if(!fs.existsSync(backup))fs.copyFileSync(archive,backup,fs.constants.COPYFILE_EXCL);
   if(sha(fs.readFileSync(backup))!==ORIGINAL)throw Error('Backup verification failed.');
   const tmp=archive+'.zh-new';fs.writeFileSync(tmp,result,{flag:'wx'});
   if(sha(fs.readFileSync(tmp))!==sha(result))throw Error('Temporary file verification failed.');
   try{fs.renameSync(tmp,archive);}catch(e){fs.unlinkSync(tmp);throw e;}
   console.log('Installed v0.2.0. Verified original backup:',backup);return;
 }
 if(!fs.existsSync(backup))throw Error('No original backup found; no changes made.');
 const source=fs.readFileSync(backup);if(sha(source)!==ORIGINAL)throw Error('Backup hash mismatch.');
 const expected=rewrite(source);
 if(![LEGACY,sha(expected)].includes(sha(fs.readFileSync(archive))))throw Error('Current app is not this patch (possibly updated); refusing to replace it.');
 const tmp=archive+'.zh-restore';fs.writeFileSync(tmp,source,{flag:'wx'});
 try{fs.renameSync(tmp,archive);}catch(e){fs.unlinkSync(tmp);throw e;}
 console.log('Restored original archive. Backup retained.');
}
try{run()}catch(e){console.error('STOP:',e.message);process.exitCode=1;}



