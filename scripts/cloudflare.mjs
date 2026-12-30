import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const [mode] = process.argv.slice(2);
const env = {...process.env,NEXT_PUBLIC_DREAM_CF_BUILD:'1',NEXT_TELEMETRY_DISABLED:'1',
  WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:resolve('.wrangler/logs'),
  WRANGLER_REGISTRY_PATH:resolve('.wrangler/registry'),WRANGLER_HIDE_BANNER:'true'};
delete env.DREAM_BACKEND_LOCAL;
delete env.DREAM_UI_DEMO;
delete env.DREAM_ENABLE_INDEXING;
delete env.NEXT_PUBLIC_DREAM_LIVE;
delete env.DREAM_COMPILE_VIEWS;
if (mode==='build-production') {
  env.DREAM_COMPILE_VIEWS='1';
  env.NEXT_PUBLIC_DREAM_LIVE='1';
  env.DREAM_ENABLE_INDEXING='1';
}

function run(binary,args,options={}) {
  const result=spawnSync(binary,args,{stdio:'inherit',env,...options});
  if (result.error) throw result.error;
  if (result.status!==0) process.exit(result.status||1);
}
function app(name,...args) {
  const cli=name==='wrangler'?'node_modules/wrangler/bin/wrangler.js':'node_modules/@opennextjs/cloudflare/dist/cli/index.js';
  run(process.execPath,[cli,...args]);
}
function build() {
  run(process.execPath,['scripts/sync-design.mjs']);
  if(mode==='build-production')run(process.execPath,['scripts/compile-views.mjs']);
  app('opennextjs-cloudflare','build');
  if(mode==='build-production')run(process.execPath,['scripts/render-public.mjs']);
}
function manifest() {
  const directory='docs/cloudflare-proof';
  mkdirSync(directory,{recursive:true});
  const bundle=readFileSync('.open-next/worker.js');
  writeFileSync(directory+'/artifact.json',JSON.stringify({variant:'cloudflare-preview',
    entry:'.open-next/worker.js',entrySha256:createHash('sha256').update(bundle).digest('hex')},null,2)+'\n');
}
if (mode==='build-production') {
  build();
} else if (mode==='build') {
  build();
  manifest();
} else if (mode==='migrate-local') {
  app('wrangler','d1','migrations','apply','DB','--local','--config','wrangler.jsonc');
} else if (mode==='local') {
  app('wrangler','dev','--local','--ip','127.0.0.1','--port','8787','--var','DREAM_MODE:local','--config','wrangler.jsonc');
} else if (mode==='dry-run'||mode==='production-dry-run') {
  // Let Wrangler manage temporary output instead of keeping per-release bundles.
  app('wrangler','deploy','--dry-run','--config',mode==='production-dry-run'?'wrangler.production.jsonc':'wrangler.jsonc');
} else if (mode==='config') {
  const databaseId=env.DREAM_STAGING_D1_ID;
  if (!/^[a-f0-9-]{36}$/i.test(databaseId||'') || /^0{8}-0{4}-0{4}-0{4}-/.test(databaseId)) {
    throw new Error('Configure DREAM_STAGING_D1_ID with the UUID of a staging D1 database.');
  }
  const cfg=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
  cfg.d1_databases[0].database_id=databaseId;
  cfg.vars.DREAM_EMAIL_FROM='support@dreaminterpretation.online';
  cfg.vars.DREAM_EMAIL_ENABLED=env.DREAM_EMAIL_ENABLED==='1'?'1':'0';
  if (cfg.vars.DREAM_EMAIL_ENABLED==='1') {
    cfg.send_email=[{name:'AUTH_EMAIL',allowed_sender_addresses:[cfg.vars.DREAM_EMAIL_FROM]}];
  }
  if (env.DREAM_STAGING_WORKER_NAME) {
    if (!/^dreaminterpretation-[a-z0-9-]*staging$/.test(env.DREAM_STAGING_WORKER_NAME)) throw new Error('Use a DreamInterpreter staging Worker name.');
    cfg.name=env.DREAM_STAGING_WORKER_NAME;
  }
  writeFileSync('.wrangler-staging.json',JSON.stringify(cfg,null,2)+'\n');
} else if (mode==='deploy-preview') {
  const cfg=JSON.parse(readFileSync('.wrangler-staging.json','utf8'));
  if (cfg.routes?.length || cfg.vars.DREAM_MODE!=='preview' || !/^dreaminterpretation-[a-z0-9-]*staging$/.test(cfg.name) ||
      /^0{8}-0{4}-0{4}-0{4}-/.test(cfg.d1_databases[0].database_id)) throw new Error('A valid isolated staging configuration is required.');
  app('wrangler','deploy','--config','.wrangler-staging.json');
} else {
  throw new Error('Unknown Cloudflare operation.');
}
