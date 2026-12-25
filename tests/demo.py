"""Run against the local tests/server.mjs with Playwright and Chromium."""
import os
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:8765'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
    for w,h in [(320,480),(360,755),(740,340),(1366,800)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<900,has_touch=w<900)
        a=ctx.new_page()
        a.set_default_timeout(4500)
        errors,api=[],[]
        a.on('pageerror',lambda e:errors.append(e.stack[:240]))
        a.on('request',lambda r:api.append(r.url) if '/api/' in r.url else None)
        a.goto(url+'/')
        a.evaluate("""localStorage.setItem('counterdesk.v2:owner@example.com','private-marker')""")
        a.locator('a.btn.primary[href="/app/?demo=1"]').first.click()
        a.wait_for_selector('#demoCompany')
        assert a.locator('#demoBar').bounding_box()['y']==0
        assert a.evaluate('document.documentElement.scrollWidth')<=w
        for t in ['SCOM','EQTY','COOP','KCB','EABL']:
            a.select_option('#demoCompany',t)
            assert a.evaluate('CUR')==t
            assert a.evaluate('''()=>BOARD.length===5 && CMP.picks.length===3 && CMP.picks.every(k=>k!==CUR && d(k).price>0)
                && DB.yrs[CUR].rows.filter(r=>r.eps).length===5 && DB.hist[CUR].length>200
                && verdict(CUR).score>0 && book().rows.length===5 && ratios(CUR).pe>0'''),t
        a.select_option('#demoCompany','SCOM')
        for target in ['c-market','c-cmp','c-yrs','c-div','s-verdict','s-own','dash']:
            a.locator('[data-go="'+target+'"]').click()
            a.wait_for_selector('#'+('viewDash' if target=='dash' else target))
            if target=='c-market':
                a.fill('input[data-k=price]','48')
                assert '24.00' in a.inner_text('#demoRatios')
            if target=='c-cmp':
                assert '48.00' in a.inner_text('#cmpTbl')
        a.click('#demoReset')
        a.wait_for_selector('#demoCompany')
        assert a.evaluate('d("SCOM").price===24 && !LS && !window.__acct')
        a.goto(url+'/app/?demo=1&t=EABL')
        a.wait_for_selector('#demoCompany')
        assert a.evaluate('CUR')=='EABL'
        assert a.evaluate("localStorage.getItem('counterdesk.v2:owner@example.com')")=='private-marker'
        assert not api,api
        a.locator('#demoBar a[href*="signup"]').click()
        a.wait_for_selector('#wAgree')
        assert not a.locator('#viewDash').is_visible()
        a.click('#acct a[href*="demo=1"]')
        a.wait_for_selector('#demoCompany')
        assert not errors,errors
        print(w,'demo passed')
        ctx.close()
    browser.close()
