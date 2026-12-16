import MeasurementsPanel from '../components/MeasurementsPanel'
import { PageHeader } from '../components/ui'

export default function Measurements() {
  return (
    <>
      <PageHeader title="Pomiary ciała" subtitle="Waga, tkanka tłuszczowa i obwody w czasie" />
      <MeasurementsPanel />
    </>
  )
}
