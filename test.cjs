'use strict';
// Offline regression test. Requires the exact official original 3.3.3.91 file and a closed Z-Library process.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),cp=require('node:child_process'),assert=require('node:assert/strict');
const source=process.argv[2];if(!source)throw Error('Usage: node test.cjs <original app.asar> [verified v0.1.0 app.asar]');
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'zlib-zh-regression-')),res=path.join(root,'resources'),app=path.join(res,'app.asar'),backup=app+'.zh-original-3.3.3.91';
const OG='5447289b0b1e1ea7bcf332ab31285f49d2f413850527415db6d86382e43cfb7b',V1='e528356eed74d34bd60d77bc1530777238e0eeb572a332344afa37009584cf74';
const run=(mode,ok=true)=>{const p=cp.spawnSync(process.execPath,[path.join(__dirname,'patch.cjs'),mode,root],{encoding:'utf8'});assert.equal(p.status===0,ok,p.stdout+p.stderr);return p.stdout+p.stderr};
const check=(label,f)=>{f();console.log('PASS',label)};
try{
 assert.equal(sha(source),OG);fs.mkdirSync(res);fs.copyFileSync(source,app);
 let zh;
 check('clean install + verified backup',()=>{run('install');zh=sha(app);assert.notEqual(zh,OG);assert.equal(sha(backup),OG)});
 check('idempotent reinstallation',()=>{assert.match(run('install'),/already installed/);assert.equal(sha(app),zh)});
 check('restore retains original backup',()=>{run('restore');assert.equal(sha(app),OG);assert.equal(sha(backup),OG)});
 if(process.argv[3]){
  assert.equal(sha(process.argv[3]),V1);
  check('v0.1.0 upgrade',()=>{fs.copyFileSync(process.argv[3],app);run('install');assert.equal(sha(app),zh);assert.equal(sha(backup),OG)});
  check('v0.2.0 restore after upgrade',()=>{run('restore');assert.equal(sha(app),OG)});
  check('direct v0.1.0 restore',()=>{fs.copyFileSync(process.argv[3],app);run('restore');assert.equal(sha(app),OG)});
 }
 check('unknown archive rejected without overwrite',()=>{fs.writeFileSync(app,'unknown archive');const h=sha(app);run('install',false);run('restore',false);assert.equal(sha(app),h);assert.equal(sha(backup),OG)});
 check('broken backup rejected without overwrite',()=>{fs.copyFileSync(source,app);fs.writeFileSync(backup,'bad backup');run('install',false);run('restore',false);assert.equal(sha(app),OG)});
 console.log('All requested offline regression checks passed.');
}finally{
 // Delete only this freshly created test fixture, never the user's installation.
 if(fs.existsSync(res)){for(const f of fs.readdirSync(res))fs.unlinkSync(path.join(res,f));fs.rmdirSync(res);}fs.rmdirSync(root);
}

