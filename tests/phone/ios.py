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

def find(pattern): return f"[...document.querySelectorAll('button, a')].reverse().find(b => {pattern}.test(b.ariaLabel || '') || {pattern}.test(b.textContent.trim()))"
def go(name, pattern, wait=1.5):
    box = middle(find(pattern))
    print('点', name, box, flush=True)
    if box: tap(box[0], box[1])
    time.sleep(wait)
    picture(name)
def back():
    js('(history.back(), 1)')
    time.sleep(1.2)

open_practice(['go', 'cancel'])
time.sleep(3)
tap(size['width'] / 2, js('innerHeight') * .2)
time.sleep(2)
go('打字-菜单', '/^菜单$/'); back()
go('打字-章节', '/第 1 章/'); back()
go('打字-词典信息', '/^默写/'); back()
open_practice(['go'])
time.sleep(1)
for letter in 'go': key(letter)
time.sleep(3)
picture('结算')
go('结算-分享', '/分享/', 3); back()
go('结算-菜单', '/^菜单$/'); back()
go('结算-捐款', '/支持我们/', 3); back()
CSS = lambda text: js("((document.getElementById('try') || document.head.appendChild(Object.assign(document.createElement('style'), {id: 'try'}))).textContent = " + json.dumps(text) + ", 1)")
CSS('html.phone-page body { overflow: visible }')
time.sleep(1)
go('不裁-分享', '/分享/', 3); back()
go('不裁-捐款', '/支持我们/', 3); back()
CSS('html.phone-page, html.phone-page body { height: 100% }')
time.sleep(1)
go('满高-分享', '/分享/', 3); back()
CSS('')
time.sleep(1)
go('还原-分享', '/分享/', 3); back()
for path in ('/settings', '/gallery', '/analysis'):
    open_page(path); time.sleep(6); picture('页' + path.replace('/', '-'))
driver.quit()
