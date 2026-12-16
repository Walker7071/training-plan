import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import StatsPanels from '../components/StatsPanels'
import { Button, PageHeader } from '../components/ui'

export default function Dashboard() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader
        title={`Cześć, ${user?.displayName.split(' ')[0]}!`}
        subtitle="Podsumowanie Twoich treningów"
        actions={
          <>
            <Link to="/workouts"><Button variant="secondary">Dziennik</Button></Link>
            <Link to="/plans"><Button>Moje plany</Button></Link>
          </>
        }
      />
      <StatsPanels />
    </>
  )
}
