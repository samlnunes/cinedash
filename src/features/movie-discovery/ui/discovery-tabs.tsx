import { Button } from '@/shared/ui/button'
import {
  useDiscoveryStore,
  type DiscoveryTab,
} from '../model/discovery.store'
import { t } from '@/shared/i18n'

const TABS: { value: DiscoveryTab; label: string }[] = [
  { value: 'trending', label: t('Em alta') },
  { value: 'popular', label: t('Populares') },
]

export function DiscoveryTabs() {
  const { tab, setTab } = useDiscoveryStore()

  return (
    <div className="flex gap-1">
      {TABS.map((item) => (
        <Button
          key={item.value}
          variant={tab === item.value ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTab(item.value)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  )
}
