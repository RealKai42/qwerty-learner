import { reducePanelKey } from '../../src/pages/Typing/components/MdMistakePanel/keyboard'
import { expect, test } from '@playwright/test'

test.describe('MD 面板键盘状态机', () => {
  test('无选中：↑ 选加入最靠下，↓ 选撤销最靠上', () => {
    expect(reducePanelKey(null, 'ArrowUp', 3, 2)).toEqual({ selection: { section: 'add', index: 2 }, handled: true })
    expect(reducePanelKey(null, 'ArrowDown', 3, 2)).toEqual({ selection: { section: 'rm', index: 0 }, handled: true })
    expect(reducePanelKey(null, 'ArrowUp', 0, 2)).toEqual({ selection: null, handled: false })
    expect(reducePanelKey(null, 'ArrowDown', 3, 0)).toEqual({ selection: null, handled: false })
  })

  test('加入区：↑ 上移，越界关闭；↓/Enter 确认', () => {
    const up = reducePanelKey({ section: 'add', index: 2 }, 'ArrowUp', 3, 2)
    expect(up).toEqual({ selection: { section: 'add', index: 1 }, handled: true })
    expect(reducePanelKey({ section: 'add', index: 0 }, 'ArrowUp', 3, 2)).toEqual({ selection: null, handled: true })
    expect(reducePanelKey({ section: 'add', index: 1 }, 'ArrowDown', 3, 2)).toEqual({ selection: null, action: 'add', handled: true })
    expect(reducePanelKey({ section: 'add', index: 1 }, 'Enter', 3, 2)).toEqual({ selection: null, action: 'add', handled: true })
  })

  test('撤销区：↓ 下移，越界关闭；↑/Enter 确认', () => {
    expect(reducePanelKey({ section: 'rm', index: 0 }, 'ArrowDown', 3, 2)).toEqual({
      selection: { section: 'rm', index: 1 },
      handled: true,
    })
    expect(reducePanelKey({ section: 'rm', index: 1 }, 'ArrowDown', 3, 2)).toEqual({ selection: null, handled: true })
    expect(reducePanelKey({ section: 'rm', index: 1 }, 'ArrowUp', 3, 2)).toEqual({ selection: null, action: 'undo', handled: true })
    expect(reducePanelKey({ section: 'rm', index: 1 }, 'Enter', 3, 2)).toEqual({ selection: null, action: 'undo', handled: true })
  })

  test('关闭后再次同方向重新展开', () => {
    const closed = { selection: null as null, handled: true }
    expect(closed).toEqual({ selection: null, handled: true })
    expect(reducePanelKey(null, 'ArrowDown', 3, 2)).toEqual({ selection: { section: 'rm', index: 0 }, handled: true })
    expect(reducePanelKey(null, 'ArrowUp', 3, 2)).toEqual({ selection: { section: 'add', index: 2 }, handled: true })
  })

  test('无选中 Enter 不消费（保留开始/暂停）', () => {
    expect(reducePanelKey(null, 'Enter', 3, 2)).toEqual({ selection: null, handled: false })
  })
})
