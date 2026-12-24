import { BACKDROP_TRANSITION } from '@/components/ui/transitions'
import { Dialog, Transition } from '@headlessui/react'
import classNames from 'classnames'
import { Fragment } from 'react'

export type Placement = 'left' | 'top' | 'right' | 'bottom'

interface DrawerProps {
  open?: boolean
  placement?: Placement
  onClose?: () => void
  children?: React.ReactNode
  classNames?: string
}

const transitionDirectionMap = {
  left: 'motion-safe:-translate-x-full',
  right: 'motion-safe:translate-x-full',
  top: 'motion-safe:-translate-y-full',
  bottom: 'motion-safe:translate-y-full',
}

export default function Drawer(props: DrawerProps) {
  const { open = false, placement = 'left', onClose, children } = props

  function onCloseDrawer() {
    onClose?.()
  }
  const transitionDirection = transitionDirectionMap[placement]

  return (
    <Transition show={open} appear as={Fragment}>
      <Dialog as="div" className="relative z-30" onClose={onCloseDrawer}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black bg-opacity-25" />
        </Transition.Child>

        <div className="fixed inset-0 h-full w-full">
          <Transition.Child
            as={Fragment}
            enter="transition ease-out duration-[250ms]"
            enterFrom={`motion-reduce:opacity-0 ${transitionDirection}`}
            enterTo="opacity-100"
            leave="transition ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo={`motion-reduce:opacity-0 ${transitionDirection}`}
          >
            <Dialog.Panel
              className={classNames(`${placement}-0`, props.classNames || '', 'absolute flex h-full w-[35rem] flex-col shadow-2xl')}
            >
              {children}
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  )
}
