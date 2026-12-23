import Image from 'next/image';
import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <Image
      src="/finkeep.svg"
      width={36}
      height={36}
      alt=""
      unoptimized
      className={cn('shrink-0', className)}
    />
  );
}
