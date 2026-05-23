import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from './utils';

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn('relative flex w-full touch-none select-none items-center', className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1 w-full grow overflow-hidden rounded-full bg-[var(--lab-panel-2)]">
      <SliderPrimitive.Range className="absolute h-full bg-[var(--lab-cyan)]" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block h-4 w-4 rounded-full border border-[var(--lab-cyan)] bg-[var(--lab-bg)] ring-offset-[var(--lab-bg)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
