import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from './styles'

export type NoticeProps = {
  title: string
  detail: string
  actions: { text: string; onClick: () => void }[]
}

/** In place of the text and the keys, when there is nothing to type. The last action is the main one. */
export default function PhoneNotice({ title, detail, actions }: NoticeProps) {
  return (
    <div
      role="alert"
      className="flex min-h-0 flex-1 flex-col justify-end px-column pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-center"
    >
      <div className="flex flex-1 flex-col justify-center">
        <p className="text-xl font-semibold text-gray-900 dark:text-gray-100">{title}</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-gray-500 [text-wrap:balance] dark:text-gray-400">{detail}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        {actions.map(({ text, onClick }, i) => (
          <button key={text} type="button" onClick={onClick} className={i === actions.length - 1 ? PHONE_PRIMARY_BUTTON : PHONE_BUTTON}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
