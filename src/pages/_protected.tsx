import { useEffect } from 'react'
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth'
import { useDiscoveryStore } from '@/features/movie-discovery'
import { useThemeStore } from '@/features/theme'
import { ProtectedHeader } from '@/widgets/protected-header'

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
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    useDiscoveryStore.persist.rehydrate()
    useThemeStore.persist.rehydrate()
  }, [userId])

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <ProtectedHeader />
      {/* pt = altura do header fixo (4rem) + respiro; pb = barra de abas no celular */}
      <main className="mx-auto max-w-[1920px] px-4 pt-[5.5rem] pb-24 sm:px-[4%] md:pb-10">
        <Outlet />
      </main>
    </div>
  )
}
