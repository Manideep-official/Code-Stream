import React from 'react'
import { TextInput, View, Text, type TextInputProps } from 'react-native'
import { cn } from '../../lib/utils'

export interface InputProps extends TextInputProps {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  disabled?: boolean
  className?: string
  name?: string
  type?: string
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, InputProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      id,
      multiline = false,
      secureTextEntry,
      numberOfLines,
      disabled = false,
      editable,
      onChangeText,
      onChange,
      type,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId()
    const inputId = id || `input-${generatedId}`
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`
    const isSecure = secureTextEntry ?? type === 'password'

    return (
      <View className="w-full">
        {label && (
          <Text nativeID={`${inputId}-label`} className="block text-sm font-medium text-text-secondary mb-1.5">
            {label}
          </Text>
        )}
        <View className="relative">
          {leftIcon && (
            <View className="absolute inset-y-0 left-0 pl-3 flex items-center justify-center pointer-events-none text-text-muted">
              {leftIcon}
            </View>
          )}
          <TextInput
            ref={ref}
            nativeID={inputId}
            className={cn(
              'w-full rounded-lg bg-bg-secondary border px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors',
              'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none',
              error
                ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
                : 'border-border-primary',
              leftIcon ? 'pl-10' : '',
              rightIcon ? 'pr-10' : '',
              multiline ? 'min-h-[100px] py-3' : '',
              className
            )}
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            multiline={multiline}
            secureTextEntry={isSecure}
            numberOfLines={numberOfLines}
            editable={editable ?? !disabled}
            onChangeText={onChangeText}
            onChange={onChange}
            {...props}
          />
          {rightIcon && (
            <View className="absolute inset-y-0 right-0 pr-3 flex items-center justify-center text-text-muted">
              {rightIcon}
            </View>
          )}
        </View>
        {error && (
          <Text nativeID={errorId} className="mt-1.5 text-sm text-error-500" accessibilityRole="alert">
            {error}
          </Text>
        )}
        {helperText && !error && (
          <Text nativeID={helperId} className="mt-1.5 text-sm text-text-muted">
            {helperText}
          </Text>
        )}
      </View>
    )
  }
)

Input.displayName = 'Input'

export interface TextareaProps extends TextInputProps {
  label?: string
  error?: string
  helperText?: string
  disabled?: boolean
  className?: string
}

export const Textarea = React.forwardRef<React.ComponentRef<typeof TextInput>, TextareaProps>(
  ({ className, label, error, helperText, id, multiline = true, disabled = false, editable, onChangeText, onChange, ...props }, ref) => {
    const generatedId = React.useId()
    const inputId = id || `textarea-${generatedId}`
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`

    return (
      <View className="w-full">
        {label && (
          <Text nativeID={`${inputId}-label`} className="block text-sm font-medium text-text-secondary mb-1.5">
            {label}
          </Text>
        )}
        <TextInput
          ref={ref}
          nativeID={inputId}
          className={cn(
            'w-full rounded-lg bg-bg-secondary border px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors min-h-[100px]',
            'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none',
            error
              ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
              : 'border-border-primary',
            className
          )}
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
          multiline={multiline}
          editable={editable ?? !disabled}
          onChangeText={onChangeText}
          onChange={onChange}
          {...props}
        />
        {error && (
          <Text nativeID={errorId} className="mt-1.5 text-sm text-error-500" accessibilityRole="alert">
            {error}
          </Text>
        )}
        {helperText && !error && (
          <Text nativeID={helperId} className="mt-1.5 text-sm text-text-muted">
            {helperText}
          </Text>
        )}
      </View>
    )
  }
)

Textarea.displayName = 'Textarea'

export interface LabelProps {
  required?: boolean
  className?: string
  children?: React.ReactNode
}

export const Label = React.forwardRef<React.ComponentRef<typeof Text>, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <Text
      ref={ref}
      className={cn('block text-sm font-medium text-text-secondary mb-1.5', className)}
      {...props}
    >
      {children}
      {required && <Text className="text-error-500 ml-1">*</Text>}
    </Text>
  )
)

Label.displayName = 'Label'

export interface CheckboxProps extends TextInputProps {
  label?: string
  description?: string
  className?: string
}

export const Checkbox = React.forwardRef<React.ComponentRef<typeof TextInput>, CheckboxProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const generatedId = React.useId()
    const checkboxId = id || `checkbox-${generatedId}`

    return (
      <View className="flex items-start gap-3">
        <TextInput
          ref={ref}
          nativeID={checkboxId}
          className={cn(
            'mt-0.5 h-4 w-4 rounded border-border-primary text-primary-600',
            className
          )}
          {...props}
        />
        {label && (
          <View className="text-sm">
            <Text className="font-medium text-text-primary">{label}</Text>
            {description && (
              <Text className="text-text-muted mt-0.5">{description}</Text>
            )}
          </View>
        )}
      </View>
    )
  }
)

Checkbox.displayName = 'Checkbox'
