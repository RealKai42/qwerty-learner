import SettingScroll from './SettingScroll'
import styles from './index.module.css'
import {
  inputErrorDetectionAtom,
  leftRightTranspositionDetectionAtom,
  isIgnoreCaseAtom,
  isShowAnswerOnHoverAtom,
  isShowPrevAndNextWordAtom,
  isTextSelectableAtom,
  minorInputErrorDetectionAtom,
  randomConfigAtom,
  retryPracticeSettingsAtom,
  twoPassChapterAtom,
} from '@/store'
import { Switch } from '@headlessui/react'
import { useAtom } from 'jotai'
import { useCallback } from 'react'

export default function AdvancedSetting() {
  const [randomConfig, setRandomConfig] = useAtom(randomConfigAtom)
  const [isShowPrevAndNextWord, setIsShowPrevAndNextWord] = useAtom(isShowPrevAndNextWordAtom)
  const [isIgnoreCase, setIsIgnoreCase] = useAtom(isIgnoreCaseAtom)
  const [isTextSelectable, setIsTextSelectable] = useAtom(isTextSelectableAtom)
  const [isShowAnswerOnHover, setIsShowAnswerOnHover] = useAtom(isShowAnswerOnHoverAtom)
  const [inputErrorDetection, setInputErrorDetection] = useAtom(inputErrorDetectionAtom)
  const [minorInputErrorDetection, setMinorInputErrorDetection] = useAtom(minorInputErrorDetectionAtom)
  const [leftRightTranspositionDetection, setLeftRightTranspositionDetection] = useAtom(leftRightTranspositionDetectionAtom)
  const [retrySettings, setRetrySettings] = useAtom(retryPracticeSettingsAtom)
  const [twoPassChapter, setTwoPassChapter] = useAtom(twoPassChapterAtom)
  const onToggleBlockRetryFromRetry = useCallback(
    (checked: boolean) => setRetrySettings((old) => ({ ...old, blockRetryFromRetry: checked })),
    [setRetrySettings],
  )
  const onToggleLeaveDictationOnRetry = useCallback(
    (checked: boolean) => setRetrySettings((old) => ({ ...old, leaveDictationOnRetry: checked })),
    [setRetrySettings],
  )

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
          <span className={styles.sectionLabel}>输入错误识别</span>
          <span className={styles.sectionDescription}>
            开启后，QWERTY 同排相邻键等明显输入错误只提示，不计入错题本和加练；关闭后全部按记忆错误处理
          </span>
          <div className={styles.switchBlock}>
            <Switch checked={inputErrorDetection} onChange={setInputErrorDetection} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`输入错误识别已${
              inputErrorDetection ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>左右手转置识别</span>
          <span className={styles.sectionDescription}>开启后，50ms 内相邻字符互换且分别来自左右手时判为输入错误；默认跟随输入错误识别</span>
          <div className={styles.switchBlock}>
            <Switch checked={leftRightTranspositionDetection} onChange={setLeftRightTranspositionDetection} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`左右手转置已${
              leftRightTranspositionDetection ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>空格 / 标点类输入错误</span>
          <span className={styles.sectionDescription}>空格、逗号、句号和连字符等排版差异单独识别，默认开启，不受上面的总开关影响</span>
          <div className={styles.switchBlock}>
            <Switch checked={minorInputErrorDetection} onChange={setMinorInputErrorDetection} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`标点类识别已${
              minorInputErrorDetection ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>章节双练：抄写 + 默写</span>
          <span className={styles.sectionDescription}>开启后，每个章节先正常打字一遍，完成后自动在同一章节进入默写，再显示结果</span>
          <div className={styles.switchBlock}>
            <Switch checked={twoPassChapter} onChange={setTwoPassChapter} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`章节双练已${
              twoPassChapter ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>加练词不再进入加练</span>
          <span className={styles.sectionDescription}>开启后，来自加练区间的词再次出错时不会继续追加新的加练副本</span>
          <div className={styles.switchBlock}>
            <Switch checked={retrySettings.blockRetryFromRetry} onChange={onToggleBlockRetryFromRetry} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`加练不再递归已${
              retrySettings.blockRetryFromRetry ? '开启' : '关闭'
            }`}</span>
          </div>
        </div>
        <div className={styles.section}>
          <span className={styles.sectionLabel}>进入加练时退出默写</span>
          <span className={styles.sectionDescription}>开启后，进入加练区间会自动退出默写模式，普通练习阶段的默写不受影响</span>
          <div className={styles.switchBlock}>
            <Switch checked={retrySettings.leaveDictationOnRetry} onChange={onToggleLeaveDictationOnRetry} className="switch-root">
              <span aria-hidden="true" className="switch-thumb" />
            </Switch>
            <span className="text-right text-xs font-normal leading-tight text-gray-600">{`加练退出默写已${
              retrySettings.leaveDictationOnRetry ? '开启' : '关闭'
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
