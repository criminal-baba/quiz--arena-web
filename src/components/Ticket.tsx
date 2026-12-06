import type { ReactNode } from 'react';

export function Notch({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`absolute size-6 rounded-full bg-white ${className}`} />
  );
}

export function Ticket({
  children,
  stub,
  large = false,
}: {
  children: ReactNode;
  stub: ReactNode;
  large?: boolean;
}) {
  return (
    <div
      className={`on-primary shrink-0 overflow-hidden bg-strong text-white ${large ? 'rounded-result' : 'rounded-panel'}`}
    >
      <div className="px-6 py-5">{children}</div>
      <div className="relative border-t-[3px] border-dashed border-white px-6 py-4">
        {stub}
        <Notch className="-top-[13px] -left-3" />
        <Notch className="-top-[13px] -right-3" />
      </div>
    </div>
  );
}
