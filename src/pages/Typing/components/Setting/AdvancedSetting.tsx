import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import {
  currentDictInfoAtom,
  errorHandleConfigAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isShowAnswerOnHoverAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  pronunciationIsOpenAtom,
  randomConfigAtom,
  wordCompletionPauseConfigAtom,
} from '@/store'
import { Switch } from '@headlessui/react'
import * as Slider from '@radix-ui/react-slider'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback } from 'react'

export default function AdvancedSetting() {
  const [randomConfig, setRandomConfig] = useAtom(randomConfigAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const [isIgnoreCase, setIsIgnoreCase] = useAtom(isIgnoreCaseAtom)
  const [isTextSelectable, setIsTextSelectable] = useAtom(isTextSelectableAtom)
  const [isShowAnswerOnHover, setIsShowAnswerOnHover] = useAtom(isShowAnswerOnHoverAtom)
  const [isKunreiShikiEnabled, setIsKunreiShikiEnabled] = useAtom(isKunreiShikiEnabledAtom)
  const [errorHandleConfig, setErrorHandleConfig] = useAtom(errorHandleConfigAtom)
  const [completionPauseConfig, setCompletionPauseConfig] = useAtom(wordCompletionPauseConfigAtom)
  const isPronunciationOpen = useAtomValue(pronunciationIsOpenAtom)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language

  const onToggleRandom = useCallback(
    (checked: boolean) => {
      setRandomConfig((prev) => ({
        ...prev,
        isOpen: checked,
      }))
    },
    [setRandomConfig],
  )

  const onToggleLastAndNextWord = useCallback(
    (checked: boolean) => {
      setIsShowPrevAndNextWord(checked)
    },
    [setIsShowPrevAndNextWord],
  )

  const onToggleIgnoreCase = useCallback(
    (checked: boolean) => {
      setIsIgnoreCase(checked)
    },
    [setIsIgnoreCase],
  )

  const onToggleTextSelectable = useCallback(
    (checked: boolean) => {
      setIsTextSelectable(checked)
    },
    [setIsTextSelectable],
  )
  const onToggleShowAnswerOnHover = useCallback(
    (checked: boolean) => {
      setIsShowAnswerOnHover(checked)
    },
    [setIsShowAnswerOnHover],
  )

  return (
    <SettingScroll>
      <div className={styles.tabContent}>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>章节乱序</span>
          <span className={styles.sectionDescription}>开启后，每次练习章节中单词会随机排序。下一章节生效</span>
          <div className={styles.switchBlock}>
            <Switch checked={randomConfig.isOpen} onChange={onToggleRandom} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`随机已${
              randomConfig.isOpen ? '开启' : '关闭'
            }`}</span>
          </div>
          {currentLanguage === 'romaji' && (
            <div className={styles.section}>
              <span className={styles.sectionLabel}>罗马音注音显示</span>
              <span className={styles.sectionDescription}>
                切换平文式（shi、chi、tsu）或训令式（si、ti、tu）注音显示。两种输入始终兼容，也可混用。
              </span>
              <div className={styles.switchBlock}>
                <Switch
                  checked={isKunreiShikiEnabled}
                  onChange={setIsKunreiShikiEnabled}
                  aria-label="使用训令式注音显示"
                  className="switch-root"
                >
                  <span aria-hidden="true" className="switch-thumb" />
                </Switch>
                <span className="text-right text-xs font-normal leading-tight text-gray-600">
                  {isKunreiShikiEnabled ? '训令式' : '平文式'}
                </span>
              </div>
            </div>
          )}
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>练习时展示上一个/下一个单词</span>
          <span className={styles.sectionDescription}>开启后，练习中会在上方展示上一个/下一个单词</span>
          <div className={styles.switchBlock}>
            <Switch checked={isShowPrevAndNextWord} onChange={onToggleLastAndNextWord} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`展示单词已${
              isShowPrevAndNextWord ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>输错后保留输入</span>
          <span className={styles.sectionDescription}>开启后，输错时不会清空，可以按退格键修改，全部正确后进入下一个单词</span>
          <div className={styles.switchBlock}>
            <Switch
              checked={errorHandleConfig.type === 'continue'}
              onChange={(checked: boolean) => setErrorHandleConfig((old) => ({ ...old, type: checked ? 'continue' : 'clear' }))}
              aria-label="输错后保留输入"
              className="switch-root"
            >
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`保留输入已${
              errorHandleConfig.type === 'continue' ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>完成单词后停顿</span>
          <span className={styles.sectionDescription}>开启后，输入正确会停顿一会儿再进入下一个单词，按空格可以直接继续</span>
          <div className={styles.switchBlock}>
            <Switch
              checked={completionPauseConfig.isOpen}
              onChange={(checked: boolean) => setCompletionPauseConfig((old) => ({ ...old, isOpen: checked }))}
              aria-label="完成单词后停顿"
              className="switch-root"
            >
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`停顿已${
              completionPauseConfig.isOpen ? '开启' : '关闭'
            }`}</span>
          </div>
          {completionPauseConfig.isOpen && (
            <>
              <div className={styles.block}>
                <span className={styles.blockLabel}>停顿时长</span>
                <div className="flex h-5 w-full items-center justify-between">
                  <Slider.Root
                    value={[completionPauseConfig.duration]}
                    min={500}
                    max={5000}
                    step={500}
                    className="slider"
                    onValueChange={([duration]) => setCompletionPauseConfig((old) => ({ ...old, duration }))}
                  >
                    <Slider.Track>
                      <Slider.Range />
                    </Slider.Track>
                    <Slider.Thumb aria-label="停顿时长" />
                  </Slider.Root>
                  <span className="ml-4 w-10 text-xs font-normal text-gray-600 dark:text-gray-400">
                    {completionPauseConfig.duration / 1000} 秒
                  </span>
                </div>
              </div>
              <div className={styles.block}>
                <span className={styles.blockLabel}>停顿时再读一遍单词</span>
                {!isPronunciationOpen && <span className="text-xs text-gray-600 dark:text-gray-400">单词发音已关闭，打开发音后生效</span>}
              </div>
              <div className={styles.switchBlock}>
                <Switch
                  checked={completionPauseConfig.isOpenPronunciation}
                  disabled={!isPronunciationOpen}
                  onChange={(checked: boolean) => setCompletionPauseConfig((old) => ({ ...old, isOpenPronunciation: checked }))}
                  aria-label="停顿时再读一遍单词"
                  className="switch-root"
                >
                  <span aria-hidden="true" className="switch-thumb" />
                </Switch>
                <span className="text-right text-xs font-normal leading-tight text-gray-600">{`朗读已${
                  completionPauseConfig.isOpenPronunciation ? '开启' : '关闭'
                }`}</span>
              </div>
            </>
          )}
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>是否忽略大小写</span>
          <span className={styles.sectionDescription}>开启后，输入时不区分大小写，如输入“hello”和“Hello”都会被认为是正确的</span>
          <div className={styles.switchBlock}>
            <Switch checked={isIgnoreCase} onChange={onToggleIgnoreCase} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`忽略大小写已${
              isIgnoreCase ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>是否允许选择文本</span>
          <span className={styles.sectionDescription}>开启后，可以通过鼠标选择文本 </span>
          <div className={styles.switchBlock}>
            <Switch checked={isTextSelectable} onChange={onToggleTextSelectable} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`选择文本已${
              isTextSelectable ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>是否允许默写模式下显示提示</span>
          <span className={styles.sectionDescription}>开启后，可以通过鼠标 hover 单词显示正确答案 </span>
          <div className={styles.switchBlock}>
            <Switch checked={isShowAnswerOnHover} onChange={onToggleShowAnswerOnHover} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`显示提示已${
              isShowAnswerOnHover ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
      </div>
    </SettingScroll>
  )
}
