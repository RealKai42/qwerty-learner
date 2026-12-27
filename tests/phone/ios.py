"""Real Safari in the iPhone simulator, touched from outside. Pictures go to the log, because files cannot be fetched."""
import base64, json, os, subprocess, sys, time, urllib.request
from appium import webdriver
from appium.options.ios import XCUITestOptions
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput
from selenium.webdriver.common.actions import interaction

listed = json.loads(subprocess.check_output(['xcrun', 'simctl', 'list', 'devices', 'available', '-j']))['devices']
phones = [(runtime.split('iOS-')[-1], d['name'], d['udid']) for runtime, ds in listed.items() if 'iOS' in runtime for d in ds if d['name'].startswith('iPhone')]
newest = max(tuple(map(int, p[0].split('-'))) for p in phones)
names = [p for p in phones if tuple(map(int, p[0].split('-'))) == newest]
phone = next((p for p in names if p[1] in ('iPhone 17', 'iPhone 16')), names[0])
print('手机', phone, flush=True)
subprocess.run(['xcrun', 'simctl', 'boot', phone[2]])
subprocess.run(['xcrun', 'simctl', 'bootstatus', phone[2]], stdout=subprocess.DEVNULL, timeout=400)
print('已开机', flush=True)
options = XCUITestOptions()
options.set_capability('appium:usePreinstalledWDA', True)
options.set_capability('appium:prebuiltWDAPath', os.environ['WDA_APP'])
options.udid = phone[2]
options.set_capability('appium:bundleId', 'com.apple.mobilesafari')
options.set_capability('appium:shouldTerminateApp', False)
options.set_capability('appium:platformVersion', phone[0].replace('-', '.'))
options.set_capability('appium:wdaLaunchTimeout', 240000)
options.set_capability('appium:simulatorStartupTimeout', 600000)
options.set_capability('appium:newCommandTimeout', 1800)
from appium.webdriver.client_config import AppiumClientConfig
driver = webdriver.Remote(options=options, client_config=AppiumClientConfig(remote_server_addr='http://127.0.0.1:4723', timeout=600))
print('已连上', flush=True)
def js(code):
    """What the page answers, or None when it is gone."""
    try:
        reply = urllib.request.urlopen(urllib.request.Request('http://localhost:4390/ask', code.encode()), timeout=20).read()
    except OSError:
        return None
    answer = json.loads(reply) if reply else {}
    if 'error' in answer: print('页面报错', code[:80], answer['error'], flush=True)
    return answer.get('value')

def open_page(path):
    subprocess.run(['xcrun', 'simctl', 'openurl', phone[2], 'http://localhost:4390' + path])

def wait_for(code, seconds=90):
    end = time.time() + seconds
    while time.time() < end:
        if js(code): return True
        time.sleep(1)
    return False

def picture(name):
    open('/tmp/p.png', 'wb').write(base64.b64decode(driver.get_screenshot_as_base64()))
    subprocess.run(['sips', '-Z', '900', '-s', 'format', 'jpeg', '-s', 'formatOptions', '45', '/tmp/p.png', '--out', '/tmp/p.jpg'], stdout=subprocess.DEVNULL)
    print(f'@@IMG {name} {base64.b64encode(open("/tmp/p.jpg", "rb").read()).decode()}', flush=True)

def check(name, ok, detail=''):
    print(('通过' if ok else '不通过'), name, detail, flush=True)

# The page does not know where Safari puts it on the screen. One touch, seen from both sides, tells.
size = driver.get_window_size()
print('屏幕', size, flush=True)


def post(path, value):
    urllib.request.urlopen(urllib.request.Request('http://localhost:4390' + path, json.dumps(value).encode()), timeout=20).read()

top = 62
def tap(x, y):
    driver.execute_script('mobile: tap', dict(x=float(x), y=float(top + y)))

def calibrate():
    """Safari does not tell where the page begins."""
    global top
    guess, y = top, js('innerHeight') * .2
    tap(size['width'] / 2, y)
    touch = js('window.lastTouch')
    print('碰到', touch, '猜', y, flush=True)
    if touch: top = guess + y - touch[1]

def middle(code):
    box = js(f'(() => {{ const b = ({code}); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height] }})()')
    return box

BUTTON = lambda name, root='document': f"[...{root}.querySelectorAll('button')].find(b => (b.ariaLabel || b.textContent).trim() === '{name}' || b.textContent.trim() === '{name}')"

def press(name, root='document'):
    box = middle(BUTTON(name, root))
    print('点', name, box, flush=True)
    if box: tap(box[0], box[1])
    return box

def key(letter):
    box = middle(f"[...document.querySelectorAll('section[aria-label] [role=button], [data-testid=phone-keyboard] [role=button], [role=button][aria-label]')].find(b => (b.ariaLabel || b.textContent).trim() === '{letter}')")
    if not box: return print('没有这个键', letter, flush=True)
    tap(box[0], box[1])

def notes(clear=True):
    found = js('notes.splice(0)' if clear else 'notes')
    for line in found or []: print('   ', json.dumps(line, ensure_ascii=False), flush=True)

def on_screen():
    """The names on the screen of the phone, also those of the sheet of the system."""
    try: source = driver.page_source
    except Exception as error: return print('没有拿到屏幕内容', str(error)[:200], flush=True)
    import re
    names = [n for n in re.findall(r'(?:name|label)="([^"]{1,60})"', source)]
    seen = list(dict.fromkeys(names))
    return seen

def open_practice(names, dark=False):
    post('/words', names)
    open_page('/')
    print('载入', wait_for('document.readyState === "complete"', 180), flush=True)
    stored = js("""(localStorage.clear(), Object.entries({hasStartedOnPhone:'true',currentDict:'"cet6"',hasPeekedOnPhone:'true',currentChapter:'0',interfaceLanguage:'zh',
      donation: JSON.stringify({supports:[{at:Date.now(),amount:12}],shown:{},dismissals:0,deferrals:0})}).forEach(([k,v]) => localStorage.setItem(k,v)), window.isOld = true, 1)""")
    print('存好', stored, flush=True)
    js("setTimeout(() => location.replace('/'), 50)")
    time.sleep(3)
    is_open = wait_for("!window.isOld && !!document.querySelector('[data-testid=phone-word]')", 120)
    if not is_open: picture('没打开'); print(js('[location.href, document.body.innerText.slice(0, 300)]'), flush=True)
    print('打开了', is_open, js('[innerWidth, innerHeight, navigator.userAgent]'), flush=True)
    time.sleep(1)
    calibrate()

open_practice(['go'])
# Safari explains itself once, over the keys. The first touch only closes that.
time.sleep(3)
tap(size['width'] / 2, js('innerHeight') * .2)
time.sleep(2)
picture('打开')
for letter in 'go': key(letter)
time.sleep(3)
print('打完了', js("!!document.querySelector('[aria-label=练习结果]')"), flush=True)
notes()
picture('结算')

SHARE = "[...document.querySelectorAll('button')].find(b => /分享/.test(b.ariaLabel || b.title || ''))"
CHAIN = """(() => { const out = []; const b = [...document.querySelectorAll('button')].find(b => /保存或分享|保存图片/.test(b.textContent)); if (!b) return 'no dialog';
  const r = b.getBoundingClientRect(); const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  for (let e = b; e; e = e.parentElement) { const s = getComputedStyle(e); out.push([e.tagName, e.id, String(e.className).slice(0, 80), 'op ' + s.opacity, 'tf ' + s.transform, s.visibility, s.display, s.position, 'z ' + s.zIndex, 'an ' + e.getAnimations().map(a => a.playState + ':' + (a.transitionProperty || a.animationName) + ':' + a.currentTime).join('|'), [e.offsetWidth, e.offsetHeight].join('x')].join(' ; ')) }
  return { at: at && at.textContent.slice(0, 20), html: document.documentElement.className, scroll: [scrollX, scrollY, visualViewport.offsetTop, visualViewport.pageTop, visualViewport.height], out } })()"""
def dump(name):
    found = js(CHAIN)
    print('样式', name, flush=True)
    if isinstance(found, dict):
        for line in found.pop('out'): print('   ', line, flush=True)
    print('   ', found, flush=True)
print('分享按钮', middle(SHARE), flush=True)
tap(*middle(SHARE)[:2])
picture('刚点')
dump('刚点')
time.sleep(3)
picture('过3秒')
dump('过3秒')
js("(document.body.style.transform = 'translateZ(0)', 1)"); time.sleep(1); picture('强制重画'); js("(document.body.style.transform = '', 1)")
js("(document.querySelector('[id^=headlessui-dialog]').style.outline = '6px solid red', document.querySelector('[id^=headlessui-dialog]').style.background = 'yellow', 1)"); time.sleep(1); picture('描边')
js("(document.body.insertAdjacentHTML('beforeend', '<div style=\"position:fixed;left:20px;top:300px;width:100px;height:100px;background:red;z-index:99\"></div>'), 1)"); time.sleep(1); picture('红方块')
print('根', js("[...document.body.children].map(e => [e.tagName, e.id, e.className, getComputedStyle(e).position, e.getBoundingClientRect().height, e.innerHTML.length].join(' '))"), flush=True)
press('关闭对话框')
time.sleep(2)
picture('关了')
press('菜单')
time.sleep(2)
picture('菜单')
driver.quit()
