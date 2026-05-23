import { type HireServiceData, type SubscriptionPlanData, type SubPlanData } from '../../services/firestore'

export interface BusSelectionStepProps {
  buses: (HireServiceData & { id: string })[]
  selectedBus: (HireServiceData & { id: string }) | null
  onSelectBus: (bus: (HireServiceData & { id: string }) | null) => void
  onNext: () => void
  onBack: () => void
  selectedPlan: (SubscriptionPlanData & { id: string }) | null
  selectedSubPlan: (SubPlanData & { id: string }) | null
  totalPrice: number
}

export default function BusSelectionStep({
  buses,
  selectedBus,
  onSelectBus,
  onNext,
  onBack,
  selectedPlan,
  selectedSubPlan,
  totalPrice,
}: BusSelectionStepProps) {
  const formatPrice = (price: number) => `GH₵ ${price.toLocaleString()}`

  const handleBusSelect = (bus: HireServiceData & { id: string }) => {
    if (selectedBus?.id === bus.id) {
      onSelectBus(null)
    } else {
      onSelectBus(bus)
    }
  }

  return (
    <>
      <h2>Assign a Bus</h2>
      <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: '16px' }}>
        {selectedPlan && `You selected: ${selectedPlan.name} — ${selectedSubPlan?.name} (${selectedSubPlan?.seatCapacity} seats, ${formatPrice(totalPrice)})`}
      </p>
      <p style={{ color: '#6b7280', fontSize: '.85rem', marginBottom: '24px' }}>
        Choose a bus for your subscription or skip to register. You can manage buses later.
      </p>
      <div className="buses-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        {buses.length === 0 ? (
          <p style={{ color: '#9ca3af', textAlign: 'center', gridColumn: '1 / -1' }}>
            No buses available. You can skip this step.
          </p>
        ) : (
          buses.map(bus => (
            <div key={bus.id} className={`bus-card ${selectedBus?.id === bus.id ? 'selected' : ''}`}
              onClick={() => handleBusSelect(bus)} style={{ cursor: 'pointer' }}>
              {bus.imageUrl && <img src={bus.imageUrl} alt={bus.title} loading="lazy" />}
              <div className="bus-card-body">
                <h3>{bus.title}</h3>
                <p>{bus.description}</p>
                <div className="bus-capacity">Up to {bus.capacity} seats</div>
                <button className="subscribe-cta" style={{ fontSize: '.8rem', padding: '8px 16px' }}>
                  {selectedBus?.id === bus.id ? 'Selected' : 'Assign Bus'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ marginTop: '24px', display: 'flex', gap: '12px', justifyContent: 'center' }}>
        <button className="modal-submit" onClick={onNext}>
          {selectedBus ? 'Continue to Register' : 'Skip & Register'}
        </button>
      </div>
      <button className="back-btn" onClick={onBack}>← Back to Plans</button>
    </>
  )
}
