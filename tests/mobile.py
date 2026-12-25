"""Optional mobile test. Start node tests/server.mjs, then run python tests/mobile.py with Playwright and Chromium."""
from playwright.sync_api import sync_playwright
import os
p=sync_playwright().start()
browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
url='http://127.0.0.1:8765/app/'
import time
for w,h,lang in [(320,480,'en'),(360,755,'en'),(740,340,'sw')]:
 c=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,locale=lang)
 page=c.new_page()
 page.set_default_timeout(6500)
 errors=[]
 page.on('pageerror',lambda e:errors.append(e.stack[:240]))
 page.goto(url);page.wait_for_selector('#wAgree');page.wait_for_timeout(350)
 print('Welcome',w,page.locator('#acctBox').bounding_box(),page.evaluate('document.documentElement.scrollWidth'),errors)
 assert page.locator('#acctBox').bounding_box()['y']>=0
 page.check('#wAgree');page.click('[data-act=w-signup]')
 page.fill('#acctEmail','user'+str(time.time_ns())+'@example.com');page.fill('#acctPw','testing-only-2026');page.click('#acctGo')
 page.wait_for_selector('.board');page.wait_for_timeout(250)
 print('Desk',w,page.locator('.board').bounding_box(),page.evaluate('document.documentElement.scrollWidth'),errors)
 assert page.locator('.board').bounding_box()['y']>=0 and page.evaluate('document.documentElement.scrollWidth')<=w
 page.evaluate('''()=>{DB.hold={SCOM:{sh:5,px:15},GLD:{sh:2,px:4}};d('SCOM').price=20;d('GLD').price=5;DB.macro.usd=130;DB.macro.asOf=new Date().toISOString().slice(0,10);drawAll();}''')
 page.evaluate("setView('desk');openSection('s-own',false)")
 page.click("#fxDesk button.ghost");page.wait_for_selector("[data-m=usd]")
 page.fill("[data-m=usd]","120");assert page.evaluate("book().total")==1300
 page.fill("[data-m=usd]","130");page.evaluate("setView('dash')")
 print(page.locator('#dBookR').inner_text(),page.evaluate('book().total'))
 assert page.evaluate('book().total')==1400
 page.wait_for_function("navigator.serviceWorker.controller!==null")
 if w==360:
  page.wait_for_timeout(3500)
  assert page.evaluate("JSON.parse(localStorage.getItem('counterdesk.sync')).base>0")
  # Visiting the demo in a signed-in browser must leave the actual desk untouched.
  key=page.evaluate("LS")
  before=page.evaluate("localStorage.getItem(LS)")
  page.goto(url+'?demo=1')
  page.wait_for_selector('#demoCompany')
  assert page.evaluate("!LS && d('SCOM').price===24 && !DB.hold.GLD")
  page.evaluate("d('SCOM').price=999;drawAll();markDirty()")
  assert page.evaluate("k=>localStorage.getItem(k)",key)==before
  page.goto(url)
  page.wait_for_selector('.board')
  assert page.evaluate("book().total===1400 && d('SCOM').price===20")
  print('Signed-in desk preserved across demo')
  c.set_offline(True);page.reload();page.wait_for_selector('.board')
  print('offline total',page.evaluate('book().total'),errors)
  assert page.evaluate('book().total')==1400
  page.evaluate("let stTmp=JSON.parse(localStorage.getItem('counterdesk.sync'));stTmp.verifiedAt=1;localStorage.setItem('counterdesk.sync',JSON.stringify(stTmp))")
  page.reload();page.wait_for_selector('#acctForm');assert not page.locator('.board').is_visible()
  print('expired gate verified')
 assert not errors,errors
 c.close()
for failed in ['account.js','js/scoring.js']:
 c=browser.new_context(viewport={'width':360,'height':620},is_mobile=True,service_workers='block')
 page=c.new_page();page.route('**/'+failed+'*',lambda r:r.abort())
 page.goto(url);page.wait_for_timeout(450)
 print(failed,'blocked',page.locator('#gateFail').is_visible())
 assert page.locator('#gateFail').is_visible()
 c.close()
browser.close()
