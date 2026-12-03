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
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-halloween-orange',
    'focus-visible:ring-offset-2 focus-visible:ring-offset-halloween-void',
    'disabled:pointer-events-none disabled:opacity-40 select-none',
  ],
  {
    variants: {
      variant: {
        default:
          'bg-halloween-purple hover:bg-halloween-purple/80 text-white shadow-[0_0_12px_rgba(138,43,226,0.5)] hover:shadow-[0_0_20px_rgba(138,43,226,0.8)]',
        ghost:
          'border border-halloween-bone/20 bg-transparent hover:bg-halloween-bone/5 text-halloween-bone/70 hover:text-halloween-bone',
        danger:
          'bg-halloween-blood/20 border border-halloween-blood hover:bg-halloween-blood/40 text-halloween-blood',
        success:
          'bg-halloween-slime/20 border border-halloween-slime hover:bg-halloween-slime/40 text-halloween-slime',
        spooky:
          'bg-gradient-to-r from-halloween-orange to-halloween-purple text-white shadow-[0_0_16px_rgba(255,100,0,0.5)] hover:shadow-[0_0_28px_rgba(255,100,0,0.8)] hover:brightness-110',
        outline:
          'border border-halloween-bone/20 bg-transparent hover:border-halloween-orange/60 hover:text-halloween-orange text-halloween-bone/60',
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
