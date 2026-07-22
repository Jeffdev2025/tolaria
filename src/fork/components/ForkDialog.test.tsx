import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ForkDialog } from './ForkDialog'

describe('ForkDialog', () => {
  it('renders the title, toolbar and body under one testid', () => {
    render(
      <ForkDialog title="Graph" testId="fork-x-dialog" onClose={vi.fn()} toolbar={<span>bar</span>}>
        <p>body</p>
      </ForkDialog>,
    )

    expect(screen.getByTestId('fork-x-dialog')).toBeInTheDocument()
    expect(screen.getByText('Graph')).toBeInTheDocument()
    expect(screen.getByText('bar')).toBeInTheDocument()
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  it('applies the sm: width override so upstream sm:max-w-lg cannot cap it', () => {
    render(<ForkDialog title="Wide" testId="fork-wide-dialog" size="wide" onClose={vi.fn()}>x</ForkDialog>)
    expect(screen.getByTestId('fork-wide-dialog').className).toContain('sm:max-w-[92vw]')
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    render(<ForkDialog title="X" testId="fork-esc-dialog" onClose={onClose}>x</ForkDialog>)
    fireEvent.keyDown(screen.getByTestId('fork-esc-dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
})
