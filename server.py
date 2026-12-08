"""Mochi local development server. Python 3.10+, no third-party packages."""
import json, os, urllib.request, urllib.error
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
BASE=Path(__file__).resolve().parent
for line in (BASE/'.env').read_text(encoding='utf-8').splitlines() if (BASE/'.env').exists() else []:
    if '=' in line and not line.lstrip().startswith('#'):
        key,value=line.split('=',1); os.environ.setdefault(key.strip(),value.strip().strip('"').strip("'"))
KEY=os.environ.get('OPENAI_API_KEY','').strip()
MODEL=os.environ.get('OPENAI_MODEL','').strip()
AI=bool(KEY and MODEL)
CODES=['ok','unsure','item','meaning','phrase','polite','quantity','price','without','confirm','thanks','grammar']
def grade(data):
    text=data.get('text'); task=data.get('task'); level=data.get('grade')
    if not isinstance(text,str) or not 0<len(text)<=500 or not isinstance(task,dict) or level not in (7,8,9): raise ValueError('Invalid input')
    prompt=(BASE/'SYSTEM_PROMPT.md').read_text(encoding='utf-8')
    # Only send the task and the anonymous learner response, not profile or event logs.
    payload={'model':MODEL,'instructions':prompt,'input':json.dumps({'grade':level,'goal':task.get('goal'),'waiter_question':task.get('prompt'),'requirements':task.get('requirements'),'reference_example':task.get('model'),'learner_response':text},ensure_ascii=False),'store':False,'max_output_tokens':250,'text':{'format':{'type':'json_schema','name':'mochi_assessment','strict':True,'schema':{'type':'object','properties':{'result':{'type':'string','enum':['pass','retry']},'code':{'type':'string','enum':CODES}},'required':['result','code'],'additionalProperties':False}}}}
    req=urllib.request.Request('https://api.openai.com/v1/responses',data=json.dumps(payload).encode(),headers={'Authorization':'Bearer '+KEY,'Content-Type':'application/json'},method='POST')
    with urllib.request.urlopen(req,timeout=18) as res: out=json.load(res)
    parts=[c['text'] for item in out.get('output',[]) for c in item.get('content',[]) if c.get('type')=='output_text']
    ans=json.loads(''.join(parts))
    if ans.get('result') not in ('pass','retry') or ans.get('code') not in CODES or (ans['result']=='pass')!=(ans['code']=='ok'): raise ValueError('Invalid model result')
    return {**ans,'mode':'ai'}
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(BASE/'public'),**kwargs)
    def reply(self,status,data):
        b=json.dumps(data).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b)
    def do_GET(self):
        if self.path=='/api/status':return self.reply(200,{'ai':AI})
        return super().do_GET()
    def do_POST(self):
        if self.path!='/api/assess':return self.reply(404,{'error':'Not found'})
        if not AI:return self.reply(503,{'error':'Local demo mode'})
        try:
            n=int(self.headers.get('Content-Length','0'))
            if n<1 or n>12000:return self.reply(400,{'error':'Invalid request size'})
            data=json.loads(self.rfile.read(n));answer=grade(data);return self.reply(200,answer)
        except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Invalid assessment data; use local fallback'})
        except Exception:return self.reply(502,{'error':'AI service unavailable; use local fallback'})
if __name__=='__main__':
    port=int(os.getenv('PORT','8000')); print(f'Mochi: http://127.0.0.1:{port} | '+('AI evaluator configured' if AI else 'Local demo (rule-based)'),flush=True)
    try:ThreadingHTTPServer(('127.0.0.1',port),Handler).serve_forever()
    except KeyboardInterrupt:print('\nMochi stopped.')
