'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from '@/components/ui/command'
import { Sun, Moon, User } from 'lucide-react'
import { NAV } from '@/lib/nav'
import { Icon } from '@/components/ui/Icon'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenProfile?: () => void
  onToggleTheme?: () => void
}

export default function CommandPalette({
  open,
  onOpenChange,
  onOpenProfile,
  onToggleTheme,
}: Props) {
  const router = useRouter()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(!open)
      }
    }

    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [open, onOpenChange])

  const runCommand = useCallback((command: () => void) => {
    onOpenChange(false)
    command()
  }, [onOpenChange])

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="انتقل إلى قسم أو إجراء…" />
      <CommandList className="custom-scrollbar">
        <CommandEmpty>لم يتم العثور على نتائج مطابقة.</CommandEmpty>

        {/* الأقسام من شجرة التنقل نفسها: لا روابط مكتوبة يدوياً قد تنكسر */}
        {NAV.map(group => (
          <CommandGroup key={group.key} heading={group.label || 'الرئيسية'}>
            {group.href && (
              <CommandItem onSelect={() => runCommand(() => router.push(group.href!))} className="flex items-center gap-2 cursor-pointer">
                {group.icon && <Icon name={group.icon} className="icon text-[var(--accent)]" />}
                <span>كل المعاملات</span>
              </CommandItem>
            )}
            {group.items.map(leaf => (
              <CommandItem key={leaf.key} onSelect={() => runCommand(() => router.push(leaf.href))} className="flex items-center gap-2 cursor-pointer">
                {leaf.icon && <Icon name={leaf.icon} className="icon text-[var(--accent)]" />}
                <span>{leaf.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}

        <CommandSeparator />

        {/* Quick Actions */}
        <CommandGroup heading="إجراءات سريعة">
          {onOpenProfile && (
            <CommandItem
              onSelect={() => runCommand(onOpenProfile)}
              className="flex items-center gap-2 cursor-pointer"
            >
              <User className="h-4 w-4 text-[var(--accent)]" />
              <span>عرض وتعديل الملف الشخصي</span>
            </CommandItem>
          )}

          {onToggleTheme && (
            <CommandItem
              onSelect={() => runCommand(onToggleTheme)}
              className="flex items-center gap-2 cursor-pointer"
            >
              <Sun className="h-4 w-4 text-amber-400 dark:hidden" />
              <Moon className="h-4 w-4 text-[var(--accent)] hidden dark:block" />
              <span>تبديل المظهر (فاتح / داكن)</span>
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
