import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-none text-sm font-bold transition-[transform,box-shadow,background-color] duration-100 ease-out focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-black focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none motion-reduce:hover:transform-none',
  {
    variants: {
      variant: {
        // White text ONLY on solid black; offset blue shadow per Neubrutalism spec
        default:
          'border-[3px] border-black bg-black text-white shadow-[4px_4px_0_#2196F3] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#2196F3] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
        // Black text on bright yellow (WCAG AAA)
        secondary:
          'border-[3px] border-black bg-[#FFEB3B] text-black shadow-[4px_4px_0_#000000] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#000000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
        // Flat white with hard black outline & yellow hover
        outline:
          'border-2 border-black bg-white text-black shadow-[3px_3px_0_#000000] hover:bg-[#FFEB3B] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#000000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
        ghost:
          'border-2 border-transparent bg-transparent text-black hover:border-black hover:bg-[#FFEB3B]',
        // Black text on red (#FF5252) so contrast meets WCAG AA!
        destructive:
          'border-[3px] border-black bg-[#FF5252] text-black shadow-[4px_4px_0_#000000] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#000000] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-11 px-5 text-sm',
        icon: 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={cn(
      'rounded-none border-[3px] border-black bg-white text-black shadow-[6px_6px_0_#000000]',
      className
    )}
    {...props}
  />
);

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-9 w-full rounded-none border-2 border-black bg-white px-3 py-1.5 font-mono text-sm font-medium text-black placeholder:text-neutral-600 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-black focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-100',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[84px] w-full rounded-none border-2 border-black bg-white px-3 py-2 font-mono text-sm font-medium text-black placeholder:text-neutral-600 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-black focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-100',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({
  className,
  ...props
}) => (
  <label
    className={cn('text-xs font-bold uppercase tracking-wide text-black', className)}
    {...props}
  />
);

export const Badge: React.FC<
  React.HTMLAttributes<HTMLSpanElement> & {
    variant?: 'default' | 'secondary' | 'outline' | 'warning' | 'success';
  }
> = ({ className, variant = 'secondary', ...props }) => {
  // WCAG AA: black text on every bright color; white text ONLY on black
  const styles = {
    default: 'bg-black text-white border-black',
    secondary: 'bg-[#FFEB3B] text-black border-black',
    outline: 'bg-white text-black border-black',
    warning: 'bg-[#FF9800] text-black border-black',
    success: 'bg-[#4CAF50] text-black border-black',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-none border-2 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide',
        styles[variant],
        className
      )}
      {...props}
    />
  );
};

export const Separator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('h-[2px] w-full bg-black', className)} />
);

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-9 w-full rounded-none border-2 border-black bg-white px-3 py-1.5 text-sm font-bold text-black focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-black focus-visible:outline-offset-2',
      className
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, description, maxWidth = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className={cn(
          'relative flex max-h-[90vh] w-full flex-col rounded-none border-4 border-black bg-white text-black shadow-[10px_10px_0_#000000]',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b-[3px] border-black bg-[#FFEB3B] px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-black">{title}</h3>
            {description ? (
              <p className="mt-0.5 text-xs font-medium text-black/80">{description}</p>
            ) : null}
          </div>
          <Button variant="outline" size="icon" onClick={onClose} aria-label="Tutup dialog">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};
