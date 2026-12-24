import fs from 'node:fs';
const fragments={
  lengthy:'漫长的',reunion:'重逢',playful:'玩闹',checkpoint:'检查点',visibility:'能见度',routine:'日常',modest:'不大',encounters:'相遇',elsewhere:'别处',improvisation:'临场发挥',relieved:'如释重负',
};
const fixTerms={
  airplane:[['飞机的攀登','飞机爬升'],['登机大门','登机口'],['登机门','登机口'],['扰流','气流']],
  anchor:[['一颗','一只']],bat:[['棒球棒','蝙蝠']],field:[['字段','田地']],watch:[['腕表','手表']],
  moth:[['飞蝇','飞蛾']],mantis:[['祈祷螳螂','螳螂']],seal:[['密封件','海豹']],slug:[['子弹','蛞蝓']],portal:[['门户网站','传送门']],
  mouse:[['鼠标','小老鼠']],robin:[['罗宾','知更鸟']],nails:[['钉子','指甲']],squid:[['乌贼','鱿鱼']],
  'guinea-pig':[['几内亚猪','豚鼠']],rooster:[['鸡公','公鸡']],table:[['表格','桌子']],orange:[['橘子','橙子']],
  'time-travel':[['时间旅游','时间旅行']],pufferfish:[['河鲀','河豚']],orca:[['逆戟鲸','虎鲸']],
};
export function polish(value,path,source){
  const [id,field]=path.split('.');
  let t=value.trim().replace(/^\s*(?:翻译(?:后的)?结果|译文|翻译|简体中文|中文翻译)[：:]\s*/,'')
    .replace(/[ \t]*\b([A-Za-z]+)\b[ \t]*/gu,(m,word)=>fragments[word]??m)
    .replaceAll('您','你').replaceAll('它们们','它们').replaceAll('梦境境','梦境')
    .replace(/([，。！？；：、])\s+/gu,'$1').replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,'')
    .replace(/(?<=\p{Script=Han})[,.?!:;]/gu,x=>({',':'，','.':'。','?':'？','!':'！',':':'：',';':'；'})[x])
    .replaceAll('在现实生活当中','在日常生活中').replaceAll('在清醒状态下的生活','现实生活')
    .replace(/(?:清醒时|清醒|醒着|觉醒|醒来时|醒来|醒时)的生活/g,'现实生活')
    .replaceAll('在清醒状态下','在现实中').replaceAll('在醒着的时候','在现实中')
    .replaceAll('梦境中的梦境','梦境').replaceAll('引发了你的注意','引起了你的注意')
    .replaceAll('请注意观察','留意').replaceAll('注意观察一下','留意').replaceAll('注意看看','留意')
    .replaceAll('考虑一下','想想').replaceAll('思考一下','想想').replaceAll('请想想','想想')
    .replaceAll('这可能是因为这样一个事实，即','也许是因为').replaceAll('可能会意味着','可能意味着')
    .replaceAll('表面的表象','表象').replaceAll('感受到一种','感到一种').replaceAll('梦见了一个梦','做了一个梦')
    .replaceAll('如果是这样的话','如果是这样').replaceAll('感觉到的感觉','感受')
    .replace(/梦见[“「]([^”」]{1,12})[”」]/gu,'梦见$1')
    .replace(/^(梦见.{1,14}?)(?:可以探索|可以揭示|可以反映出|可以代表|可以象征着)/u,'$1，可能反映出')
    .replaceAll('，，','，').replaceAll('。。','。')
    .replaceAll('请注意，','留意一下，').replaceAll('请注意','留意').replaceAll('请记住','回想一下')
    .replaceAll('可能会让你感到','可能让你觉得').replaceAll('可能会让你','可能让你')
    .replaceAll('请问','').replaceAll('呢呢？','呢？');
  if(/\bwaking\b/i.test(source)){
    t=t.replace(/(?:清醒的?状态下|清醒的?状态中|清醒状态时|清醒时|清醒的时候|醒着时)的?/gu,part=>part.endsWith('的')?'现实中的':'现实中')
      .replace(/(?<!提)醒着的(?!人)/gu,'现实中的').replaceAll('清醒状态的','现实中的')
      .replaceAll('在现实中中','在现实中').replaceAll('现实中的生活','日常生活').replaceAll('现实中的状态','现实情况')
      .replaceAll('现实中的场景','现实情境').replaceAll('现实中的情景','现实情境').replaceAll('现实中的时间点','现实中的时刻');
  }
  if(/\bdream(s|er|ing)?\b/i.test(source)&&!/\b(ambition|career|aspiration|life goal)s?\b/i.test(source))
    t=t.replaceAll('梦想家','做梦的人').replaceAll('梦想','梦境');
  if(/\breading\b/i.test(source)&&/dream|interpret|meaning/i.test(source))t=t.replaceAll('阅读方式','解读方式');
  if(/\brelief\b/i.test(source))t=t.replaceAll('救济','轻松').replaceAll('解脱感','如释重负的感觉');
  for(const [a,b] of fixTerms[id]||[])t=t.replaceAll(a,b);
  const heading=/\.(scenes|details|context)\.\d+\.0$/.test(path);
  if(heading)t=t.replace(/[。；，]$/,'').replace(/^你正在/,'').replace(/^你在梦中/,'').replaceAll('一颗未使用的锚','一只没用过的锚');
  if(field==='faq'&&path.endsWith('.0')||field==='focus'&&source.endsWith('?'))t=t.replace(/[？。]?$/,'？');
  return t;
}
export function errors(t,path,source){
  const problems=[];
  if(!t||!/\p{Script=Han}/u.test(t))problems.push('缺少中文');
  if(/[A-Za-z\uFFFD\uE000-\uF8FF]|[<>*#]|https?:|[⁇]/u.test(t))problems.push('混入外语或标记');
  if(/(.{4,})\1\1|([^\d。？！…])\2\2\2/u.test(t))problems.push('重复');
  if(/[，；、：]$/.test(t)||source.length>80&&t.length<source.length*.17)problems.push('疑似截断');
  if(/\.scenes\.\d+\.1$/.test(path)&&t.length<37)problems.push('解读太短');
  if(source.length>70&&/[.?!]$/.test(source)&&!/[。！？』」”）…]$/u.test(t))problems.push('末句不完整');
  if(/(?:译文如下|请提供|翻译成简体中文|无需额外解释|作为一个人工智能)/u.test(t))problems.push('模型指令');
  return problems;
}
export function editMap(files){
  const edits=new Map();
  for(const file of files){
    if(!fs.existsSync(file))continue;
    for(const row of fs.readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean)){
      const [slug,field,...tokens]=row.split(' ');
      const body=tokens.join(' ');
      if(!field||!body)throw Error('Invalid correction '+slug);
      if(field==='titles'&&body.split('|').length!==6)throw Error('Expected 6 titles for '+slug);
      if(field==='titles')body.split('|').forEach((title,i)=>edits.set(slug+'.scenes.'+i+'.0',title));
      else edits.set(slug+'.'+field,body);
    }
  }
  return edits;
}
