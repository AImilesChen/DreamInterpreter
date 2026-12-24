"""Local second translation. Uses a local CTranslate2 MADLAD model only."""
import sys, os, json, time, re
from pathlib import Path
root=Path(__file__).resolve().parents[2]/'.wrangler'
models=root/'zh-translation'
sys.path.insert(0,str(models/'runtime'))
if os.name=='nt' and (models/'cuda').exists():
    os.environ['PATH']=str(models/'cuda')+os.pathsep+os.environ.get('PATH','')
    dll=os.add_dll_directory(str(models/'cuda'))
import ctranslate2
import sentencepiece as sp
from opencc import OpenCC
code=sys.argv[1] if len(sys.argv)>1 else 'zh'
assert re.fullmatch('[a-z]{2,3}',code)
work=root/'locales'
queue=json.loads((work/code/'jobs.json').read_text('utf8'))
output=work/(code+'-madlad-v1.jsonl')
done=set()
if output.exists():
    for line in output.read_text('utf8').splitlines():
        if line.strip():done.add(json.loads(line)['key'])
pattern=re.compile(sys.argv[2] if len(sys.argv)>2 else '.')
jobs=[j for j in queue if j['key'] not in done and any(pattern.search(x) for x in j['paths'])]
jobs.sort(key=lambda j:len(j['text']))
if len(sys.argv)>3:jobs=jobs[:int(sys.argv[3])]
if not jobs:sys.exit(0)
device=os.getenv('DREAM_TRANSLATION_DEVICE','cuda')
translator=ctranslate2.Translator(str(models/'madlad'),device=device,compute_type='int8_float16' if device=='cuda' else 'int8',intra_threads=4)
tok=sp.SentencePieceProcessor(model_file=str(models/'madlad'/'spiece.model'))
convert=OpenCC('t2s').convert if code=='zh' else str
started=time.monotonic()
size=80
with output.open('a',encoding='utf8') as f:
    for i in range(0,len(jobs),size):
        group=jobs[i:i+size]
        inputs=[line+['</s>'] for line in tok.encode(['<2'+code+'> '+j['text'] for j in group],out_type=str)]
        res=translator.translate_batch(inputs,batch_type='tokens',max_batch_size=3800,beam_size=1,no_repeat_ngram_size=4,max_decoding_length=235)
        for j,r in zip(group,res):
            value=convert(tok.decode(r.hypotheses[0])).strip()
            if value:f.write(json.dumps(dict(key=j['key'],value=value),ensure_ascii=False)+'\n')
        f.flush()
        if i%320==0 or i+size>=len(jobs):print(min(i+size,len(jobs)),len(jobs),round(time.monotonic()-started,1),flush=True)
