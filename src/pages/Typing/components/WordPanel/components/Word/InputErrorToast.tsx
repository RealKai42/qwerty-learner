type InputErrorToastProps = {
  visible: boolean
}

/** 输入错误不进入错题本；短暂提示，避免用户误以为需要撤销。 */
export default function InputErrorToast({ visible }: InputErrorToastProps) {
  if (!visible) return null

  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-gray-900/90 px-3 py-1.5 text-xs text-white shadow-lg dark:bg-gray-100/90 dark:text-gray-900">
      输入错误未录入错题本，可继续输入
    </div>
  )
}
