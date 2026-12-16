import MeasurementsPanel from '../components/MeasurementsPanel'
import { PageHeader } from '../components/ui'
import { t } from '../i18n'

export default function Measurements() {
  return (
    <>
      <PageHeader title={t('Body measurements')} subtitle={t('Weight, body fat and circumferences over time')} />
      <MeasurementsPanel />
    </>
  )
}
