import { cn } from '@/utils/ui'
import { type VariantProps, cva } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import * as React from 'react'

/**
 * The buttons look like the keys that people type on here: light on the upper edge, shade on the lower one, and they go down
 * when they are pressed. On a phone, they look like the buttons above the keyboard, and what a finger can press is higher than
 * what there is to see.
 */
const buttonVariants = cva(
  'key-press flex h-8 shrink-0 items-center justify-center rounded-md px-3.5 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 phone:h-11 phone:rounded-full phone:border-[6px] phone:border-transparent phone:bg-clip-padding phone:px-3 phone:text-[15px]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground enabled:hover:bg-primary-hover not-phone:key-primary',
        secondary:
          'bg-secondary text-secondary-foreground enabled:hover:text-foreground not-phone:key-cap not-phone:enabled:hover:bg-accent',
        outline:
          'text-secondary-foreground enabled:hover:text-foreground phone:bg-gray-500/10 not-phone:key-cap not-phone:enabled:hover:bg-accent',
        ghost: 'text-secondary-foreground enabled:hover:bg-accent enabled:hover:text-foreground',
        destructive: 'bg-red-600 text-white enabled:hover:bg-red-700 not-phone:key-primary',
      },
      size: {
        default: '',
        lg: 'h-10 px-5 text-[15px]',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Gives its look to the only child, such as a link. */
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, ...props },
  ref,
) {
  const Component = asChild ? Slot.Root : 'button'
  return <Component ref={ref} data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
})

export { Button, buttonVariants }
