"""Optional real browser smoke test. Run python tests/browser_test.py with Playwright/Chromium installed.
Set MOCHI_TEST_ISOLATED=1 to test the rendered UI without network navigation (mock storage/status)."""
import os, subprocess, sys, time, pathlib, urllib.request, tempfile
from playwright.sync_api import sync_playwright
base=pathlib.Path(__file__).resolve().parents[1]; isolated=os.getenv('MOCHI_TEST_ISOLATED')=='1'; proc=None
try:
    if not isolated:
        env={**os.environ,'PORT':'8765','OPENAI_API_KEY':'','OPENAI_MODEL':''}; proc=subprocess.Popen([sys.executable,str(base/'server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        for i in range(30):
            try: urllib.request.urlopen('http://127.0.0.1:8765/api/status',timeout=1); break
            except OSError: time.sleep(.1)
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'); browser=p.chromium.launch(executable_path=executable if pathlib.Path(executable).exists() else None,args=['--no-sandbox']); page=browser.new_page(viewport={'width':1440,'height':1000}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        if isolated:
            page.evaluate("""() => {const store={}; Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v)}});window.fetch=async()=>({json:async()=>({ai:false})});}""");page.set_content((base/'Mochi_Demo.html').read_text())
        else:page.goto('http://127.0.0.1:8765')
        page.wait_for_selector('#start',timeout=5000);page.locator('[data-grade="9"]').click();page.fill('#studentId','S09');page.click('#start')
        def send(text):
            page.fill('#answer',text);page.click('#send');page.wait_for_function('!document.querySelector("#send") || !document.querySelector("#send").disabled',timeout=5000)
        def model():return page.evaluate('task().model')
        for i in range(4):send(model())
        page.click('#nextPhase');send("I don't know");send('idk');assert 'L1' in page.locator('.leveltitle').inner_text();page.click('#hint');page.click('#hint');assert 'L3' in page.locator('.leveltitle').inner_text();send('idk');assert 'L4' in page.locator('.leveltitle').inner_text();send(model());assert 'L0' in page.locator('.leveltitle').inner_text()
        for i in range(3):send(model())
        page.click('#nextPhase');assert page.locator('#hint').count()==0
        for i in range(4):send(model())
        page.wait_for_selector('#csvExport');assert 'You did it!' in page.locator('h1').inner_text()
        if not isolated:
            with page.expect_download() as d:page.click('#csvExport')
            assert d.value.suggested_filename.endswith('.csv')
        else:
            page.evaluate('window.exportCapture=null; download=(name,content,type)=>{window.exportCapture={name,content,type}}');page.click('#csvExport');assert page.evaluate('exportCapture.name.endsWith(".csv") && exportCapture.content.includes("S09")')
        page.click('#homeBtn');page.click('#reportBtn');assert 'S09' in page.locator('#modalContent').inner_text();assert not errors,errors
        browser.close();print('PASS: browser G9 flow, scaffolding, report and CSV export generation'+(' (isolated; storage/network mocked)' if isolated else '.'))
finally:
    if proc:proc.terminate();proc.wait(timeout=5)
