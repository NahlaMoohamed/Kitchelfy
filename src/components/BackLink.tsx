import { Link } from 'react-router'
import { useSettings } from '../settings.tsx'

export function BackLink({ to }: { to: string }) {
  const { t } = useSettings()
  return (
    <Link to={to} className="back">
      <span className="chevron" aria-hidden="true" />
      {t('common.back')}
    </Link>
  )
}
