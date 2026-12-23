import styles from './mobile.module.css'
import { useReducedMotion } from './useReducedMotion'
import classNames from 'classnames'
import { useLayoutEffect, useRef, useState } from 'react'

/** The number of words comes from src/resources/dictionary.ts, and every word is in its dictionary. */
const DICTIONARIES = [
  { name: '新概念 1', count: '900', word: 'umbrella', meaning: '伞' },
  { name: '高考', count: '3,893', word: 'keyboard', meaning: '键盘' },
  { name: '四级', count: '2,607', word: 'analyse', meaning: '分析；分解；解析' },
  { name: '六级', count: '2,345', word: 'vivid', meaning: '鲜艳的；生动的' },
  { name: '考研', count: '3,728', word: 'inevitable', meaning: '不可避免的，必然发生的' },
  { name: '专八', count: '12,197', word: 'ephemeral', meaning: '短暂的；朝生暮死的' },
  { name: '雅思', count: '3,575', word: 'architect', meaning: '建筑师，设计师；创造者' },
  { name: '托福', count: '4,264', word: 'glacier', meaning: '冰川，冰河' },
  { name: 'GRE', count: '6,515', word: 'ubiquitous', meaning: '无处不在的' },
  { name: '商务英语', count: '2,753', word: 'negotiate', meaning: '谈判，商议' },
  { name: '程序员', count: '1,700', word: 'compile', meaning: '编译，编辑，编纂' },
  { name: 'Linux', count: '575', word: 'chmod', meaning: '用来变更文件或目录的权限' },
  { name: '日语 N5', count: '669', word: 'tomodachi', meaning: '朋友' },
]
const FIRST = 2

/** A radio that receives dictionaries: the scale slides under a fixed needle. */
export default function DictionaryDial() {
  const scale = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(FIRST)
  const isMotionReduced = useReducedMotion()
  const { name, count, word, meaning } = DICTIONARIES[index]

  const getStep = (element: HTMLElement) => element.scrollWidth - element.clientWidth
  const last = DICTIONARIES.length - 1

  useLayoutEffect(() => {
    if (scale.current) scale.current.scrollLeft = (getStep(scale.current) * FIRST) / last
  }, [last])

  return (
    <div className={classNames(styles.device, styles.radio)}>
      <div className={styles.display}>
        <p className={styles.station}>
          <span>{name}</span>
          <span>{count} 词</span>
        </p>
        <p className={styles.word}>{word}</p>
        <p className={styles.meaning}>{meaning}</p>
      </div>
      <div className={styles.tuner}>
        <div
          ref={scale}
          className={styles.scale}
          role="group"
          aria-label="选择词典"
          onScroll={({ currentTarget }) => {
            const position = Math.round((currentTarget.scrollLeft / getStep(currentTarget)) * last)
            setIndex(Math.min(last, Math.max(0, position)))
          }}
        >
          {DICTIONARIES.map(({ name }, position) => (
            <button
              key={name}
              type="button"
              aria-pressed={position === index}
              onClick={() =>
                scale.current?.scrollTo({
                  left: (getStep(scale.current) * position) / last,
                  behavior: isMotionReduced ? 'auto' : 'smooth',
                })
              }
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
