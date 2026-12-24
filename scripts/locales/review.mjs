import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {load} from 'cheerio';
import {bySlug,entries} from '../../backend/dictionary.mjs';
import {sourceFor} from './catalog.mjs';
import {chineseDictionary} from '../../content/zh/dictionary.mjs';
import {symbolPage} from '../../lib/dictionary-pages.mjs';
import {chineseSymbols} from '../../content/zh/symbols.mjs';

const local = 'http://127.0.0.1:3442';
const port = 3444;
const here = new URL('./',import.meta.url);
const source=Object.fromEntries(entries.map(e=>[e.slug,{...sourceFor(e),category:e.category}]));
const {screens}=JSON.parse(readFileSync(new URL('../../generated/design.json',here),'utf8'));
const labels = {
  Relationships:'关系',Objects:'物品',Places:'地点',People:'人物',Animals:'动物',
  Body:'身体',Nature:'自然',Events:'事件',Actions:'动作',Emotions:'情绪'
};
const esc=text=>String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const drafts=new Map();
const images=new Map();
for(const slug of Object.keys(source)){
  drafts.set(slug,chineseDictionary[slug]);
  source[slug].name=chineseSymbols[slug]?.name||drafts.get(slug)?.name||source[slug].name;
  const html=load(symbolPage(screens,bySlug.get(slug)));
  source[slug].coverAlt ||= html('.flight-hero img[fetchpriority="high"]').first().attr('alt');
  const image=html('.flight-hero img[fetchpriority="high"]').first().attr('src');
  if(image?.startsWith('/') && !image.startsWith('//'))images.set(slug,image);
}

function frame(title,body){
  return '<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(title)+'</title><style>'+
    ':root{color-scheme:dark;font-family:system-ui,"Microsoft YaHei",sans-serif;background:#0c1727;color:#e9edf4}body{margin:0 auto;padding:28px clamp(16px,5vw,42px) 64px;max-width:1100px;line-height:1.7}a{color:#ffdfa2}h1,h2,h3{line-height:1.3}p{max-width:75ch}form{margin:24px 0}input,select,button{padding:8px 12px;border:1px solid #62748d;border-radius:7px;font:inherit;background:#152640;color:#e9edf4}button{cursor:pointer}section,article{margin-top:24px;border-top:1px solid #455672;padding-top:12px}li{padding:4px 0}nav a{margin-right:12px}.grid,.compare{display:grid;grid-template-columns:1fr 1fr;gap:22px}.grid{grid-template-columns:repeat(3,1fr)}.compare p{margin-top:0}.compare [lang=en]{color:#c4cede}.cover{width:min(100%,360px);height:auto;border-radius:14px}.state{font-size:.9rem;color:#c6d0df}.label{padding:8px 12px;background:#172a44;border-radius:6px}.actions{margin-top:24px}@media(max-width:680px){.compare,.grid{grid-template-columns:1fr}}'+
    '</style></head><body>'+body+'</body></html>';
}

function list(q,category){
  const filtered=Object.entries(source).filter(([slug,item]) => (!category||item.category===category) &&
    (!q||[slug,item.name,bySlug.get(slug).title].some(t=>t.toLowerCase().includes(q.toLowerCase()))));
  const opts=Object.entries(labels).map(([key,label])=>'<option value="'+key+'"'+(category===key?' selected':'')+'>'+label+'</option>').join('');
  const links=filtered.map(([slug,item])=>'<li><a href="/'+slug+'">'+esc(item.name)+'</a> <span class="state">'+
    (chineseSymbols[slug]?'精修版':'批量本地化')+'</span></li>').join('');
  return frame('中文梦境词典审阅', '<h1>中文梦境词典审阅</h1><p>共 '+Object.keys(source).length+' 篇，其中 '+Object.keys(chineseSymbols).length+
    ' 篇保留精修版。点击词条可对照中英文并查看实际页面。审阅页仅在本机显示。</p><p><a href="'+local+
    '/zh/dream-dictionary">打开当前中文版词典</a></p><form method="get"><label>词条 <input name="q" value="'+esc(q)+
    '" placeholder="如：机场、镜子、wolf"></label> <label>分类 <select name="category"><option value="">全部</option>'+opts+
    '</select></label> <button>筛选</button></form><p>找到 '+filtered.length+' 篇</p><ul class="grid">'+links+'</ul>');
}

const compare=(zh,en)=>'<div class="compare"><p>'+esc(zh)+'</p><p lang="en">'+esc(en)+'</p></div>';
function section(title,zh,en){
  return zh?.length?'<section><h2>'+title+'</h2>'+zh.map((item,i)=>Array.isArray(item)
    ? '<article>'+item.map((line,j)=>compare(line,en[i]?.[j])).join('')+'</article>'
    : compare(item,en[i])).join('')+'</section>':'';
}
function article(slug){
  const en=source[slug],zh=chineseSymbols[slug]||drafts.get(slug), image=images.get(slug);
  const imageTag=image?'<img class="cover" width="360" height="360" src="'+local+esc(image)+'" alt="'+esc(zh?.coverAlt||en.name)+'">':'';
  const status='<a href="'+local+'/zh/dream-dictionary/'+slug+'">打开中文版</a>';
  const content=zh?compare(zh.lead,en.lead)+compare(zh.coverAlt,en.coverAlt)+compare(zh.focus,en.focus)+section('整体解读',zh.overview,en.overview)+
    section('梦境场景',zh.scenes,en.scenes)+section('影响解读的细节',zh.details,en.details)+
    section('现实生活里的联系',zh.context,en.context)+compare(zh.life,en.life)+section('常见问题',zh.faq,en.faq):'<p>初稿尚未生成。</p>';
  const links=en.links.filter(s=>source[s]||chineseSymbols[s]).map(s=>'<li><a href="'+(source[s]?'/'+s:local+'/zh/dream-dictionary/'+s)+'">'+esc(chineseSymbols[s]?.name||source[s]?.name)+'</a></li>').join('');
  return frame('审阅「'+en.name+'」', '<nav><a href="/">返回审阅列表</a><a href="'+local+'/dream-dictionary/'+slug+'">英文页面</a></nav><h1>梦见'+esc(en.name)+'是什么意思？</h1><p class="label">'+status+'</p>'+
    imageTag+'<p class="state">左栏为中文内容，右栏为英文参考。已校订的文章按中文阅读习惯改写，场景和段落顺序可能不同。</p>'+content+
    '<section><h2>相关词条</h2><ul>'+links+'</ul></section>');
}
const check=()=>{
  let linked=0, validCovers=0, six=0,faq=0;
  const flagged=[];
  for(const [slug,entry] of drafts){
    if(entry.links.length && entry.links.every(s=>bySlug.has(s)))linked++;
    const image=images.get(slug);
    if(image && existsSync(new URL('../../public'+image,here)))validCovers++;
    if((chineseSymbols[slug]||entry).scenes.length===6)six++;
    if(entry.faq.length>=2)faq++;
    const issues=[];
    if(entry.scenes.length!==6)issues.push('场景少于 6 个');
    if(entry.scenes.some(([title,body])=>!/[\p{Script=Han}]/u.test(title)||body.length<36))issues.push('场景过短或含英文标题');
    if(entry.faq.some(([q,a])=>!q||!a))issues.push('FAQ 有缺项');
    if(issues.length && !chineseSymbols[slug])flagged.push({slug,issues});
  }
  return {source:Object.keys(source).length,drafts:drafts.size,reviewed:Object.keys(chineseSymbols).length,
    reviewedInBatch:Object.keys(source).filter(slug=>chineseSymbols[slug]).length,
    validCovers,linked,six,faq,flagged};
};
if(process.argv.includes('--audit')){
  console.log(JSON.stringify(check(),null,2));
} else {
  createServer((req,res)=>{
    const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
    const url=new URL(req.url,'http://127.0.0.1:'+port);
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+port){
      res.writeHead(404,headers).end();return;
    }
    const slug=url.pathname.slice(1);
    if(!slug){res.writeHead(200,headers).end(list((url.searchParams.get('q')||'').slice(0,100),url.searchParams.get('category')));return;}
    if(Object.hasOwn(source,slug)){res.writeHead(200,headers).end(article(slug));return;}
    res.writeHead(404,headers).end(frame('找不到词条','<p><a href="/">返回审阅列表</a></p>'));
  }).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
}
