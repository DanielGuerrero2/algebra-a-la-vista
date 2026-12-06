// Adapted from shadcn/ui's New York Button for this JavaScript/Preact project.
import { cloneElement, isValidElement } from 'preact';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

export const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold tracking-[-0.01em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45 disabled:active:translate-y-0 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-[0_2px_6px_rgba(14,47,36,0.18),inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#0e4e37] hover:shadow-[0_6px_16px_rgba(14,47,36,0.22)] aria-pressed:bg-[#0b3f2c]',
        outline: 'border border-input bg-paper text-ink shadow-[0_1px_2px_rgba(14,47,36,0.05)] hover:border-brand/55 hover:bg-soft hover:text-brand aria-pressed:border-brand aria-pressed:bg-soft aria-pressed:text-brand aria-pressed:shadow-[inset_0_-2px_0_var(--color-brand)]',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground aria-pressed:bg-soft aria-pressed:text-brand',
        ghost: 'text-muted hover:bg-soft hover:text-brand aria-pressed:bg-soft aria-pressed:text-brand',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'px-4 py-2',
        sm: 'px-3.5 py-2 text-xs',
        lg: 'min-h-12 px-5 py-3',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export function Button({ className, variant, size, asChild = false, children, ...props }) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild && isValidElement(children)) {
    return cloneElement(children, {
      ...props,
      class: cn(classes, children.props.class, children.props.className),
    });
  }
  return <button className={classes} {...props}>{children}</button>;
}
