import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium ring-offset-[var(--lab-bg)] transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.96]',
  {
    variants: {
      variant: {
        default: 'bg-[var(--lab-cyan)] text-[var(--lab-bg)] hover:bg-[var(--lab-cyan-soft)] hover:-translate-y-0.5 hover:shadow-[0_4px_14px_rgba(36,139,108,0.25)]',
        secondary: 'bg-[var(--lab-panel-2)] text-[var(--lab-text)] hover:bg-[var(--lab-border)] hover:-translate-y-0.5 hover:shadow-sm',
        ghost: 'text-[var(--lab-text)] hover:bg-[var(--lab-panel-2)] hover:-translate-y-0.5',
        outline: 'border border-[var(--lab-border-strong)] bg-transparent text-[var(--lab-text)] hover:bg-[var(--lab-panel-2)] hover:-translate-y-0.5',
        destructive: 'bg-[var(--lab-red)] text-white hover:opacity-90 hover:-translate-y-0.5 hover:shadow-[0_4px_14px_rgba(217,78,52,0.25)]',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-md px-6',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...props} />;
  },
);
Button.displayName = 'Button';
export { buttonVariants };
