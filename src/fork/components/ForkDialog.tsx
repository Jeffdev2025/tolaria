import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/**
 * Shared shell for every fork dialog — one place for sizing, header and the
 * flex-column body so all surfaces look and behave the same.
 *
 * Why this exists: upstream's `DialogContent` hard-codes `sm:max-w-lg`, and
 * because that is a `sm:` variant it wins over a plain `max-w-[...]` at ≥640px.
 * Every fork dialog that set its own width was silently capped at 512px. The
 * size classes below all use the `sm:` breakpoint so they actually take effect.
 */
export type ForkDialogSize = 'md' | 'lg' | 'xl' | 'wide'

const SIZE_CLASS: Record<ForkDialogSize, string> = {
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
  wide: 'sm:max-w-[92vw] w-[92vw]',
}

const HEIGHT_CLASS: Record<ForkDialogSize, string> = {
  md: 'h-[70vh]',
  lg: 'h-[75vh]',
  xl: 'h-[80vh]',
  wide: 'h-[85vh]',
}

interface ForkDialogProps {
  title: string
  size?: ForkDialogSize
  testId: string
  onClose: () => void
  /** Rendered between the header and the scrollable body — e.g. a filter bar. */
  toolbar?: React.ReactNode
  children: React.ReactNode
}

export function ForkDialog({ title, size = 'lg', testId, onClose, toolbar, children }: ForkDialogProps): React.JSX.Element {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className={cn('flex flex-col gap-3', Reflect.get(SIZE_CLASS, size), Reflect.get(HEIGHT_CLASS, size))}
        data-testid={testId}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {toolbar}
        <div className="flex-1 min-h-0 flex flex-col">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
