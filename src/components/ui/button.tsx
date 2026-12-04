import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const buttonVariants = cva(
  // Base — GPU-composited active press (transform:scale only, never layout props)
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-semibold',
    'transition-all duration-150',
    // GPU-composited active press feedback (Fitts's Law + tactile response)
    'active:scale-[0.97]',
    // Keyboard focus ring — WCAG 2.1 AA visible focus
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange',
    'focus-visible:ring-offset-2 focus-visible:ring-offset-void',
    'disabled:pointer-events-none disabled:opacity-50 select-none',
  ],
  {
    variants: {
      variant: {
        default:
          'bg-purple hover:bg-purple/80 text-white shadow-[0_0_12px_rgba(88,28,135,0.25)] hover:shadow-[0_0_20px_rgba(88,28,135,0.4)]',
        ghost:
          'border border-bone/20 bg-transparent hover:bg-bone/5 text-bone/70 hover:text-bone',
        danger:
          'bg-blood/20 border border-blood hover:bg-blood/40 text-blood',
        success:
          'bg-slime/20 border border-slime hover:bg-slime/40 text-slime',
        spooky:
          'btn-spooky text-bone shadow-md hover:shadow-lg',
        outline:
          'border border-bone/20 bg-transparent hover:border-orange/60 hover:text-orange text-bone/60',
      },
      size: {
        sm:      'h-7 px-3 text-[11px]',
        default: 'h-8 px-4 text-xs',
        lg:      'h-10 px-5 text-sm',
        icon:    'h-7 w-7 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
