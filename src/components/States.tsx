import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from './Icon';

export function Problem({
  icon,
  title,
  text,
  children,
  heading: Heading = 'h2',
}: {
  icon: IconName;
  title: string;
  text: string;
  children?: ReactNode;
  heading?: 'h1' | 'h2';
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <span className="text-primary">
        <Icon name={icon} size={56} />
      </span>
      <Heading className="text-heading font-bold">{title}</Heading>
      <p className="text-muted">{text}</p>
      {children ? <div className="w-full max-w-xs">{children}</div> : null}
    </div>
  );
}

export function Loading({ rows = 4 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex flex-col gap-3 py-2">
      <span className="text-muted">{t('common.loading')}</span>
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} aria-hidden="true" className="h-24 rounded-control bg-tint" />
      ))}
    </div>
  );
}
