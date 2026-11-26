import React from 'react'
import { View, Image, StyleSheet } from 'react-native'
import { cn, getInitials } from '../../../lib/utils'

export interface AvatarProps extends React.HTMLAttributes<HTMLViewElement> {
  src?: string | null
  alt?: string
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  shape?: 'circle' | 'square'
  status?: 'online' | 'offline' | 'busy' | 'away'
  statusPosition?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
}

const sizeClasses = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
  '2xl': 'w-24 h-24 text-xl',
}

const statusSizeClasses = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
  xl: 'w-4 h-4',
  '2xl': 'w-5 h-5',
}

const statusColors = {
  online: 'bg-success-500',
  offline: 'bg-text-muted',
  busy: 'bg-error-500',
  away: 'bg-warning-500',
}

const statusPositions = {
  'bottom-right': 'bottom-0 right-0',
  'bottom-left': 'bottom-0 left-0',
  'top-right': 'top-0 right-0',
  'top-left': 'top-0 left-0',
}

export const Avatar = React.forwardRef<HTMLViewElement, AvatarProps>(
  (
    {
      className,
      src,
      alt,
      name,
      size = 'md',
      shape = 'circle',
      status,
      statusPosition = 'bottom-right',
      ...props
    },
    ref
  ) => {
    const initials = React.useMemo(() => (name ? getInitials(name) : '?'), [name])
    const hasImage = !!src

    const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-lg'

    return (
      <View
        ref={ref}
        className={cn('relative inline-flex shrink-0 overflow-hidden bg-bg-tertiary', sizeClasses[size], shapeClass, className)}
        {...props}
      >
        {hasImage ? (
          <Image
            source={{ uri: src }}
            alt={alt || name || 'Avatar'}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <View className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-500/30 to-accent-500/30 text-text-primary font-medium select-none">
            {initials}
          </View>
        )}
        {status && (
          <View
            className={cn(
              'absolute rounded-full border-2 border-bg-primary',
              statusSizeClasses[size],
              statusColors[status],
              statusPositions[statusPosition]
            )}
            aria-label={`Status: ${status}`}
          />
        )}
      </View>
    )
  }
)

Avatar.displayName = 'Avatar'

export interface AvatarGroupProps extends React.HTMLAttributes<HTMLViewElement> {
  max?: number
  size?: keyof typeof sizeClasses
}

export const AvatarGroup = React.forwardRef<HTMLViewElement, AvatarGroupProps>(
  ({ className, children, max = 5, size = 'md', ...props }, ref) => {
    const childrenArray = React.isArray(children) ? children : [children]
    const visibleChildren = childrenArray.slice(0, max)
    const remainingCount = childrenArray.length - max

    return (
      <View ref={ref} className={cn('flex -space-x-2', className)} {...props}>
        {visibleChildren.map((child, index) => (
          <View key={index} className="relative z-10">
            {child}
          </View>
        ))}
        {remainingCount > 0 && (
          <View
            className={cn(
              'relative z-0 flex items-center justify-center bg-bg-tertiary text-text-muted font-medium border-2 border-bg-primary',
              sizeClasses[size]
            )}
            aria-label={`${remainingCount} more people`}
          >
            +{remainingCount}
          </View>
        )}
      </View>
    )
  }
)

AvatarGroup.displayName = 'AvatarGroup'