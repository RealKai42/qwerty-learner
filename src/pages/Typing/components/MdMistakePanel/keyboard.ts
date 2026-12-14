export type PanelSection = 'add' | 'rm'

export type PanelSelection = { section: PanelSection; index: number } | null

export type PanelKeyResult = {
  selection: PanelSelection
  /** 需要执行的动作；确认时带出 */
  action?: 'add' | 'undo'
  /** 是否消费了这次按键（需要 preventDefault） */
  handled: boolean
}

/**
 * 面板键盘状态机。
 * - 无选中：↑ 选加入区最靠下；↓ 选撤销区最靠上；
 * - 加入区：↑ 上移，越界关闭；↓/Enter 确认加入；
 * - 撤销区：↓ 下移，越界关闭；↑/Enter 确认撤销；
 * - 关闭后再按同方向重新展开。
 */
export function reducePanelKey(selection: PanelSelection, key: string, addCount: number, rmCount: number): PanelKeyResult {
  if (key === 'ArrowUp') {
    if (!selection) {
      return addCount > 0 ? { selection: { section: 'add', index: addCount - 1 }, handled: true } : { selection: null, handled: false }
    }
    if (selection.section === 'add') {
      if (selection.index <= 0) return { selection: null, handled: true }
      return { selection: { section: 'add', index: selection.index - 1 }, handled: true }
    }
    return { selection: null, action: 'undo', handled: true }
  }

  if (key === 'ArrowDown') {
    if (!selection) {
      return rmCount > 0 ? { selection: { section: 'rm', index: 0 }, handled: true } : { selection: null, handled: false }
    }
    if (selection.section === 'rm') {
      if (selection.index >= rmCount - 1) return { selection: null, handled: true }
      return { selection: { section: 'rm', index: selection.index + 1 }, handled: true }
    }
    return { selection: null, action: 'add', handled: true }
  }

  if (key === 'Enter') {
    if (!selection) return { selection: null, handled: false }
    return { selection: null, action: selection.section === 'add' ? 'add' : 'undo', handled: true }
  }

  if (selection) return { selection: null, handled: false }
  return { selection: null, handled: false }
}
