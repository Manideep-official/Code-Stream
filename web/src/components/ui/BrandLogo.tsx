import { cn } from '../../lib/utils'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 'h-7 sm:h-9',
  md: 'h-8 sm:h-10',
  lg: 'h-11 sm:h-14',
}

export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  return (
    <img
      src="/logo.png"
      alt="MadhuTechSkills"
      width={1600}
      height={465}
      className={cn('w-auto max-w-full object-contain select-none shrink-0', sizeClasses[size], className)}
      draggable={false}
    />
  )
}
