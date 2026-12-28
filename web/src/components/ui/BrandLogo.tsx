import { cn } from '../../lib/utils'

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 'h-8 sm:h-9',
  md: 'h-9 sm:h-10',
  lg: 'h-12 sm:h-14',
}

export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  return (
    <img
      src="/logo.png"
      alt="MadhuTechSkill"
      className={cn('w-auto object-contain select-none shrink-0', sizeClasses[size], className)}
      draggable={false}
    />
  )
}
