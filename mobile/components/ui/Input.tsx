import React from 'react'
import { TextInput, View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

// React Native TextInput props don't have onChangeText in types, but it's commonly used
// We'll extend the props to include both onChange (web) and onChangeText (native)
interface NativeInputProps {
  onChangeText?: (text: string) => void
  onChange?: (event: { nativeEvent: { text: string } }) => void
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, NativeInputProps {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  multiline?: boolean
  secureTextEntry?: boolean
  numberOfLines?: number
}

export const Input = React.forwardRef<React.ComponentRef<typeof TextInput>, InputProps>(
  ({ className, label, error, helperText, leftIcon, rightIcon, id, multiline = false, onChangeText, onChange, ...props }, ref) => {
    const inputId = id || `input-${Math.random().toString(36).substring(2, 9)}`
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`

    return (
      <View className="w-full">
        {label && (
          <Text htmlFor={inputId} className="block text-sm font-medium text-text-secondary mb-1.5">
            {label}
          </Text>
        )}
        <View className="relative">
          {leftIcon && (
            <View className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
              {leftIcon}
            </View>
          )}
          <TextInput
            ref={ref}
            id={inputId}
            className={cn(
              'w-full rounded-lg bg-bg-secondary border px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors',
              'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none',
              error
                ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20 pl-10'
                : 'border-border-primary pl-10',
              leftIcon ? 'pl-10' : '',
              rightIcon ? 'pr-10' : '',
              multiline ? 'min-h-[100px] py-3' : '',
              className
            )}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? errorId : helperText ? helperId : undefined}
            multiline={multiline}
            secureTextEntry={secureTextEntry}
            numberOfLines={numberOfLines}
            ref={ref}
            onChangeText={onChangeText}
            onChange={onChange}
            {...props}
          />
          {rightIcon && (
            <View className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-muted">
              {rightIcon}
            </View>
          )}
        </View>
        {error && (
          <Text id={errorId} className="mt-1.5 text-sm text-error-500" role="alert">
            {error}
          </Text>
        )}
        {helperText && !error && (
          <Text id={helperId} className="mt-1.5 text-sm text-text-muted">
            {helperText}
          </Text>
        )}
      </View>
    )
  }
)

Input.displayName = 'Input'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, NativeInputProps {
  label?: string
  error?: string
  helperText?: string
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, multiline = true, onChangeText, onChange, ...props }, ref) => {
    const inputId = id || `textarea-${Math.random().toString(36).substring(2, 9)}`
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`

    return (
      <View className="w-full">
        {label && (
          <Text htmlFor={inputId} className="block text-sm font-medium text-text-secondary mb-1.5">
            {label}
          </Text>
        )}
        <TextInput
          ref={ref}
          id={inputId}
          className={cn(
            'w-full rounded-lg bg-bg-secondary border px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors resize-y min-h-[100px]',
            'focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none',
            error
              ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
              : 'border-border-primary',
            className
          )}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          multiline={multiline}
          ref={ref}
          onChangeText={onChangeText}
          onChange={onChange}
          {...props}
        />
        {error && (
          <Text id={errorId} className="mt-1.5 text-sm text-error-500" role="alert">
            {error}
          </Text>
        )}
        {helperText && !error && (
          <Text id={helperId} className="mt-1.5 text-sm text-text-muted">
            {helperText}
          </Text>
        )}
      </View>
    )
  }
)

Textarea.displayName = 'Textarea'

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <Text
      ref={ref}
      className={cn('block text-sm font-medium text-text-secondary mb-1.5', className)}
      {...props}
    >
      {children}
      {required && <span className="text-error-500 ml-1" aria-hidden="true">*</span>}
    </Text>
  )
)

Label.displayName = 'Label'

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  description?: string
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, id, ...props }, ref) => {
    const checkboxId = id || `checkbox-${Math.random().toString(36).substring(2, 9)}`

    return (
      <View className="flex items-start gap-3">
        <TextInput
          ref={ref}
          type="checkbox"
          id={checkboxId}
          className={cn(
            'mt-0.5 h-4 w-4 rounded border-border-primary text-primary-600',
            'focus:ring-2 focus:ring-primary-500/20 focus:ring-offset-2 focus:ring-offset-bg-primary',
            'transition-colors cursor-pointer',
            className
          )}
          {...props}
        />
        {label && (
          <View className="text-sm">
            <Text htmlFor={checkboxId} className="font-medium text-text-primary cursor-pointer">
              {label}
            </Text>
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