import { useEffect } from 'react'
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth'
import { useDiscoveryStore } from '@/features/movie-discovery'
import { useThemeStore } from '@/features/theme'
import { ProtectedHeader } from '@/widgets/protected-header'
import { useSyncContentLanguage } from '@/features/content-language'

export const Route = createFileRoute('/_protected')({
  beforeLoad: () => {
    const { isAuthenticated } = useAuthStore.getState()
    if (!isAuthenticated()) {
      throw redirect({ to: '/login' })
    }
  },
  component: ProtectedLayout,
})

function ProtectedLayout() {
  useSyncContentLanguage()
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    useDiscoveryStore.persist.rehydrate()
    useThemeStore.persist.rehydrate()
  }, [userId])

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <ProtectedHeader />
      {/* pt = altura do header fixo (4rem) + respiro; pb = barra de abas no celular */}
      <main className="mx-auto max-w-[1920px] px-4 pt-[var(--page-top)] pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-[4%] md:pb-10">
        <Outlet />
      </main>
    </div>
  )
}
