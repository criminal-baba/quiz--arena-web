const base =
  'press flex min-h-14 w-full items-center justify-center rounded-control px-5 text-center text-answer font-bold disabled:cursor-default disabled:border-2 disabled:border-dashed disabled:border-disabled disabled:bg-tint disabled:bg-none disabled:text-muted';

const variants = {
  main: 'bg-strong text-white',
  second: 'border-[3px] border-line bg-white text-ink',
  text: 'bg-white text-primary hover:underline',
};

export function buttonClass(variant: keyof typeof variants = 'main') {
  return `${base} ${variants[variant]}`;
}
