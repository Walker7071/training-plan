import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import StatsPanels from '../components/StatsPanels'
import { Button, PageHeader } from '../components/ui'
import { t } from '../i18n'

export default function Dashboard() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader
        title={t('Hi, {name}!', { name: user?.displayName.split(' ')[0] ?? '' })}
        subtitle={t('A summary of your training')}
        actions={
          <>
            <Link to="/workouts"><Button variant="secondary">{t('Log')}</Button></Link>
            <Link to="/plans"><Button>{t('My plans')}</Button></Link>
          </>
        }
      />
      <StatsPanels />
    </>
  )
}
