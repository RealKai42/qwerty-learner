import SettingScroll from './SettingScroll'
import { SettingGroup, SettingSlider, SettingSwitch } from '@/components/ui/setting-row'
import {
  currentDictInfoAtom,
  errorHandleConfigAtom,
  hotkeyConfigAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isShowAnswerOnHoverAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  randomConfigAtom,
  wordCompletionPauseConfigAtom,
} from '@/store'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtom, useAtomValue } from 'jotai'

export default function AdvancedSetting() {
  const [randomConfig, setRandomConfig] = useAtom(randomConfigAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const [isIgnoreCase, setIsIgnoreCase] = useAtom(isIgnoreCaseAtom)
  const [isTextSelectable, setIsTextSelectable] = useAtom(isTextSelectableAtom)
  const [isShowAnswerOnHover, setIsShowAnswerOnHover] = useAtom(isShowAnswerOnHoverAtom)
  const [isKunreiShikiEnabled, setIsKunreiShikiEnabled] = useAtom(isKunreiShikiEnabledAtom)
  const [errorHandleConfig, setErrorHandleConfig] = useAtom(errorHandleConfigAtom)
  const [completionPauseConfig, setCompletionPauseConfig] = useAtom(wordCompletionPauseConfigAtom)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const peekHotkey = useAtomValue(hotkeyConfigAtom).peek

  return (
    <SettingScroll>
      <SettingGroup title="输入">
        <SettingSwitch label="忽略大小写" description="输入 hello 或 Hello 都算正确" checked={isIgnoreCase} onChange={setIsIgnoreCase} />
        <SettingSwitch
          label="输错后保留输入"
          description="用退格键修改，全部正确后进入下一个单词"
          checked={errorHandleConfig.type === 'continue'}
          onChange={(checked) => setErrorHandleConfig((old) => ({ ...old, type: checked ? 'continue' : 'clear' }))}
        />
        <SettingSwitch
          label="完成单词后停顿"
          description="停顿一会儿再进入下一个单词，按空格可以直接继续"
          checked={completionPauseConfig.isOpen}
          onChange={(isOpen) => setCompletionPauseConfig((old) => ({ ...old, isOpen }))}
        />
        {completionPauseConfig.isOpen && (
          <>
            <SettingSlider
              label="停顿时长"
              value={completionPauseConfig.duration}
              min={500}
              max={5000}
              step={500}
              format={(duration) => `${duration / 1000} 秒`}
              onChange={(duration) => setCompletionPauseConfig((old) => ({ ...old, duration }))}
            />
            <SettingSwitch
              label="停顿时再读一遍单词"
              checked={completionPauseConfig.isOpenPronunciation}
              onChange={(isOpenPronunciation) => setCompletionPauseConfig((old) => ({ ...old, isOpenPronunciation }))}
            />
          </>
        )}
      </SettingGroup>

      <SettingGroup title="显示">
        <SettingSwitch label="上一个 / 下一个单词" checked={isShowPrevAndNextWord} onChange={setIsShowPrevAndNextWord} />
        <SettingSwitch
          label="默写时可以查看答案"
          description={peekHotkey ? `鼠标移到单词上，或按住 ${formatHotkey(peekHotkey)}` : '鼠标移到单词上'}
          checked={isShowAnswerOnHover}
          onChange={setIsShowAnswerOnHover}
        />
        <SettingSwitch label="可以用鼠标选择文字" checked={isTextSelectable} onChange={setIsTextSelectable} />
        {currentLanguage === 'romaji' && (
          <SettingSwitch
            label="使用训令式罗马音"
            description="显示 si、ti、tu，而不是 shi、chi、tsu。两种写法都可以输入"
            checked={isKunreiShikiEnabled}
            onChange={setIsKunreiShikiEnabled}
          />
        )}
      </SettingGroup>

      <SettingGroup title="章节">
        <SettingSwitch
          label="打乱单词顺序"
          description="从下一章开始生效"
          checked={randomConfig.isOpen}
          onChange={(isOpen) => setRandomConfig((old) => ({ ...old, isOpen }))}
        />
      </SettingGroup>
    </SettingScroll>
  )
}
