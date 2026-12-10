"""Mochi local development server. Python 3.10+, no third-party packages."""
import json, os, re, time, hmac, sqlite3, threading, urllib.request, urllib.error
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
BASE=Path(__file__).resolve().parent
for line in (BASE/'.env').read_text(encoding='utf-8').splitlines() if (BASE/'.env').exists() else []:
    if '=' in line and not line.lstrip().startswith('#'):
        key,value=line.split('=',1); os.environ.setdefault(key.strip(),value.strip().strip('"').strip("'"))
KEY=os.environ.get('OPENAI_API_KEY','').strip()
MODEL=os.environ.get('OPENAI_MODEL','').strip()
AI=bool(KEY and MODEL)
ADMIN_PASSWORD=os.environ.get('ADMIN_PASSWORD','').strip()
DB_PATH=Path(os.environ.get('MOCHI_DB','') or BASE/'mochi.db')
CODES=['ok','unsure','item','meaning','phrase','polite','quantity','price','without','confirm','thanks','grammar']
TASKS_PER_PHASE={7:3,8:4,9:4}
STUDENT_ID=re.compile(r'^[A-Za-z0-9_.-]{1,32}$')
SESSION_ID=re.compile(r'^[A-Za-z0-9-]{8,64}$')

# ---------- storage ----------
LOCK=threading.Lock()
def db():
    con=sqlite3.connect(DB_PATH,timeout=10); con.row_factory=sqlite3.Row; return con
def init_db():
    with LOCK, db() as con:
        con.execute('''CREATE TABLE IF NOT EXISTS sessions(
            id TEXT PRIMARY KEY, student_id TEXT NOT NULL, grade INTEGER NOT NULL,
            started_at REAL NOT NULL, updated_at REAL NOT NULL, finished_at REAL, duration REAL,
            qualified INTEGER NOT NULL DEFAULT 0, phase INTEGER NOT NULL DEFAULT 0, task_index INTEGER NOT NULL DEFAULT 0,
            summary TEXT NOT NULL DEFAULT '{}', data TEXT NOT NULL DEFAULT '{}')''')
        con.execute('CREATE INDEX IF NOT EXISTS idx_rank ON sessions(grade, qualified, duration)')

def summarize(results):
    out={}
    for p in (0,1,2):
        rs=[r for r in results if isinstance(r,dict) and r.get('phase')==p]
        out[p]={'done':len(rs),'passed':sum(1 for r in rs if r.get('passed')),
                'independent':sum(1 for r in rs if r.get('independent')),
                'noKeywords':sum(1 for r in rs if r.get('passed') and r.get('keywords') is False),
                'skipped':sum(1 for r in rs if r.get('skipped')),'hints':sum(int(r.get('hints') or 0) for r in rs)}
    return out

def qualifies(grade,results):
    # Same rule as engine.js qualifies(): every task answered, none skipped, all transfer tasks passed.
    per=TASKS_PER_PHASE[grade]
    return len(results)==per*3 and not any(r.get('skipped') for r in results) and sum(1 for r in results if r.get('phase')==2 and r.get('passed'))==per

def sync_session(s):
    """Create or update a session. The server clock decides start/finish time, so the ranking cannot be edited from the browser."""
    if not isinstance(s,dict): raise ValueError('bad session')
    sid,student,grade=s.get('id'),s.get('studentId'),s.get('grade')
    results=s.get('results') if isinstance(s.get('results'),list) else []
    if not (isinstance(sid,str) and SESSION_ID.match(sid) and isinstance(student,str) and STUDENT_ID.match(student) and grade in TASKS_PER_PHASE): raise ValueError('bad session')
    now=time.time(); done=bool(s.get('done'))
    with LOCK, db() as con:
        row=con.execute('SELECT student_id,grade,started_at,finished_at FROM sessions WHERE id=?',(sid,)).fetchone()
        if row is None:
            con.execute('INSERT INTO sessions(id,student_id,grade,started_at,updated_at) VALUES(?,?,?,?,?)',(sid,student,grade,now,now))
            started,finished=now,None
        else:
            if row['student_id']!=student or row['grade']!=grade: raise ValueError('session mismatch')
            started,finished=row['started_at'],row['finished_at']
        if finished is not None: return {'ok':True,'finished':True}  # a finished session is frozen
        fields={'updated_at':now,'phase':int(s.get('phase') or 0),'task_index':int(s.get('index') or 0),
                'summary':json.dumps(summarize(results)),'data':json.dumps(s,ensure_ascii=False)}
        if done:
            fields.update(finished_at=now,duration=now-started,qualified=int(qualifies(grade,results)))
        con.execute('UPDATE sessions SET '+','.join(f'{k}=?' for k in fields)+' WHERE id=?',(*fields.values(),sid))
    return {'ok':True,'finished':done}

def leaderboard(grade,limit=50):
    with db() as con:
        rows=con.execute('''SELECT student_id, MIN(duration) AS duration, finished_at FROM sessions
            WHERE grade=? AND qualified=1 GROUP BY student_id ORDER BY duration ASC, finished_at ASC LIMIT ?''',(grade,limit)).fetchall()
    return [{'rank':i+1,'studentId':r['student_id'],'duration':round(r['duration'],1),'finishedAt':r['finished_at']} for i,r in enumerate(rows)]

def admin_sessions():
    with db() as con:
        rows=con.execute('SELECT id,student_id,grade,started_at,updated_at,finished_at,duration,qualified,phase,task_index,summary FROM sessions ORDER BY started_at DESC').fetchall()
    return [{**{k:r[k] for k in r.keys() if k!='summary'},'summary':json.loads(r['summary'])} for r in rows]

# ---------- AI assessment ----------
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

# ---------- HTTP ----------
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(BASE/'public'),**kwargs)
    def log_message(self,fmt,*args):
        if not self.path.startswith('/api/'): super().log_message(fmt,*args)
    def reply(self,status,data):
        b=json.dumps(data,ensure_ascii=False).encode();self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b)
    def body(self,limit):
        n=int(self.headers.get('Content-Length','0'))
        if n<1 or n>limit: raise ValueError('Invalid request size')
        return json.loads(self.rfile.read(n))
    def is_admin(self):
        given=self.headers.get('X-Admin-Password','')
        return bool(ADMIN_PASSWORD) and hmac.compare_digest(given.encode(),ADMIN_PASSWORD.encode())
    def admin_guard(self):
        if not ADMIN_PASSWORD: self.reply(503,{'error':'ADMIN_PASSWORD is not set in .env'}); return False
        if not self.is_admin(): self.reply(401,{'error':'Wrong password'}); return False
        return True
    def do_GET(self):
        url=urlparse(self.path); q=parse_qs(url.query)
        if url.path=='/api/status':return self.reply(200,{'ai':AI,'ranking':True,'admin':bool(ADMIN_PASSWORD)})
        if url.path=='/api/leaderboard':
            try: g=int(q.get('grade',['7'])[0])
            except ValueError: g=0
            if g not in TASKS_PER_PHASE: return self.reply(400,{'error':'grade must be 7, 8 or 9'})
            return self.reply(200,{'grade':g,'entries':leaderboard(g)})
        if url.path=='/api/admin/sessions':
            if not self.admin_guard(): return
            if q.get('full')==['1']:
                with db() as con: rows=con.execute('SELECT data,started_at,finished_at,duration,qualified FROM sessions ORDER BY started_at DESC').fetchall()
                return self.reply(200,{'sessions':[{**json.loads(r['data']),'serverStarted':r['started_at'],'serverFinished':r['finished_at'],'duration':r['duration'],'qualified':bool(r['qualified'])} for r in rows]})
            return self.reply(200,{'sessions':admin_sessions(),'leaderboards':{g:leaderboard(g) for g in TASKS_PER_PHASE}})
        if url.path=='/api/admin/session':
            if not self.admin_guard(): return
            with db() as con: row=con.execute('SELECT data,duration,qualified FROM sessions WHERE id=?',(q.get('id',[''])[0],)).fetchone()
            if not row: return self.reply(404,{'error':'Not found'})
            return self.reply(200,{'session':json.loads(row['data']),'duration':row['duration'],'qualified':bool(row['qualified'])})
        return super().do_GET()
    def do_POST(self):
        path=urlparse(self.path).path
        if path=='/api/session':
            try: return self.reply(200,sync_session(self.body(2_000_000)))
            except (ValueError,TypeError,AttributeError,json.JSONDecodeError): return self.reply(400,{'error':'Invalid session'})
        if path=='/api/admin/login':
            return self.reply(200,{'ok':True}) if self.admin_guard() else None
        if path=='/api/admin/delete':
            if not self.admin_guard(): return
            try: data=self.body(10_000)
            except (ValueError,json.JSONDecodeError): return self.reply(400,{'error':'Invalid request'})
            with LOCK, db() as con:
                if data.get('all') is True: n=con.execute('DELETE FROM sessions').rowcount
                elif isinstance(data.get('id'),str): n=con.execute('DELETE FROM sessions WHERE id=?',(data['id'],)).rowcount
                else: return self.reply(400,{'error':'Give id or all'})
            return self.reply(200,{'deleted':n})
        if path!='/api/assess':return self.reply(404,{'error':'Not found'})
        if not AI:return self.reply(503,{'error':'Local demo mode'})
        try:
            data=self.body(12000);answer=grade(data);return self.reply(200,answer)
        except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Invalid assessment data; use local fallback'})
        except Exception:return self.reply(502,{'error':'AI service unavailable; use local fallback'})

if __name__=='__main__':
    init_db()
    host=os.getenv('HOST','127.0.0.1'); port=int(os.getenv('PORT','8000'))
    print(f'Mochi: http://{host}:{port} | '+('AI evaluator configured' if AI else 'Local demo (rule-based)')+f' | admin: http://{host}:{port}/admin.html'+('' if ADMIN_PASSWORD else ' (set ADMIN_PASSWORD in .env to enable)'),flush=True)
    try:ThreadingHTTPServer((host,port),Handler).serve_forever()
    except KeyboardInterrupt:print('\nMochi stopped.')
