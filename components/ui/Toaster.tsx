'use client'

import { Toaster as SonnerToaster } from 'sonner'

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      dir="rtl"
      richColors
      closeButton
      toastOptions={{
        style: {
          fontFamily: 'var(--font-ui)',
          borderRadius: 'var(--r-sm)',
          padding: '12px 16px',
        },
      }}
    />
  )
}
