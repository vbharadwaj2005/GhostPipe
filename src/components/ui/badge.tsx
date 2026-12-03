import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const badgeVariants = cva(
  'inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-halloween-purple/30 border border-halloween-purple/50 text-halloween-glow',
        orange: 'bg-halloween-orange/20 border border-halloween-orange/50 text-halloween-orange',
        blood: 'bg-halloween-blood/20 border border-halloween-blood/50 text-halloween-blood',
        slime: 'bg-halloween-slime/20 border border-halloween-slime/50 text-halloween-slime',
        bone: 'bg-halloween-bone/10 border border-halloween-bone/20 text-halloween-bone/60',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
