import { cn, flagUrl } from '@/lib/utils'

/** Bandeira (imagem — emoji de bandeira não aparece no Windows). */
export function Flag({ code, className }: { code: string; className?: string }) {
  return (
    <img
      src={flagUrl(code)}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className={cn('inline-block h-3.5 w-5 shrink-0 rounded-[3px] object-cover ring-1 ring-white/20', className)}
    />
  )
}
