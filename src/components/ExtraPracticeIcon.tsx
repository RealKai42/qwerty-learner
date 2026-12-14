import type { SVGProps } from 'react'
import { useId } from 'react'

/**
 * 加练图标：上半区圆角箭头，下半区「X 实心块 + 分隔线 + 空心块」。
 * 颜色跟随 currentColor；右块为空心，避免填充色被误读为开关状态。
 */
export default function ExtraPracticeIcon(props: SVGProps<SVGSVGElement>) {
  const maskId = useId().replace(/:/g, '')

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      focusable="false"
      aria-hidden="true"
      {...props}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect x="1.8" y="14" width="8" height="8" rx="1.3" fill="#fff" />
          <path d="M3.8 16 7.8 20M7.8 16 3.8 20" fill="none" stroke="#000" strokeWidth="1.5" strokeLinecap="round" />
        </mask>
      </defs>
      <path d="M4.7 7.4h13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M14.3 4.6 19.3 7.4l-5 2.8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="1.8" y="14" width="8" height="8" rx="1.3" fill="currentColor" mask={`url(#${maskId})`} />
      <rect x="11.4" y="14" width="1.2" height="8" rx="0.6" fill="currentColor" />
      <rect x="14.9" y="14.7" width="6.6" height="6.6" rx="0.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}
