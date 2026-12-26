import { CopyLinkButton } from '../CopyLink'
import { useState } from 'react'

/** Copies an address for a computer. Where a phone does not allow it, the address is there to be held and copied. */
export default function CopyAddress({ url, className }: { url: string; className: string }) {
  const [hasFailed, setHasFailed] = useState(false)
  return (
    <div>
      <CopyLinkButton url={url} className={`w-full !rounded-xl ${className}`} onCopy={(isCopied) => setHasFailed(!isCopied)} />
      {hasFailed && <p className="mt-1.5 select-all break-all text-center text-[15px] text-gray-500 dark:text-gray-400">{url}</p>}
    </div>
  )
}
