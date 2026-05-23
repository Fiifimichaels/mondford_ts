import { type SubscriptionPlanData, type SubPlanData } from '../../services/firestore'

const allFeatures = [
  'Dedicated bus for your staff',
  'Route planning included',
  'Employee management dashboard',
  'Driver assignment',
  'QR code attendance tracking',
  'SMS notifications',
  'Priority support',
  'Dedicated account manager',
  'Custom integrations',
  '24/7 support',
]

const tierFeatures: Record<string, string[]> = {
  Basic: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment', 'Cancel anytime'],
  Standard: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment', 'QR code attendance tracking', 'SMS notifications', 'Priority support', 'Cancel anytime'],
  Premium: ['Dedicated bus for your staff', 'Route planning included', 'Employee management dashboard', 'Driver assignment', 'QR code attendance tracking', 'SMS notifications', 'Priority support', 'Dedicated account manager', 'Custom integrations', '24/7 support', 'Cancel anytime'],
}

export interface PlanSelectionStepProps {
  plans: (SubscriptionPlanData & { id: string })[]
  subPlans: (SubPlanData & { id: string })[]
  selectedSubPlan: (SubPlanData & { id: string }) | null
  setSelectedSubPlan: (sp: (SubPlanData & { id: string }) | null) => void
  billingPeriod: number
  setBillingPeriod: (p: number) => void
  onSelectPlan: (activePlan: SubscriptionPlanData & { id: string }) => void
}

export default function PlanSelectionStep({
  plans,
  subPlans,
  selectedSubPlan,
  setSelectedSubPlan,
  billingPeriod,
  setBillingPeriod,
  onSelectPlan,
}: PlanSelectionStepProps) {
  const availablePeriods = [...new Set(plans.map(p => p.durationMonths))].sort((a, b) => a - b)
  const activePlan = plans.find(p => p.durationMonths === billingPeriod) || plans[0]
  const bestDiscountPlan = plans.reduce((best, p) => (p.discountPercent > (best?.discountPercent || 0) ? p : best), null as (SubscriptionPlanData & { id: string }) | null)

  const filteredSubPlans = subPlans.filter(sp => sp.subscriptionPlanId === activePlan?.id)
  const displaySubPlans = filteredSubPlans.length > 0 ? filteredSubPlans : subPlans

  const getDiscountedPrice = (sp: SubPlanData & { id: string }) => {
    if (!activePlan || !activePlan.discountPercent) return sp.price
    return Math.round(sp.price * (1 - activePlan.discountPercent / 100))
  }

  const getPeriodTotal = (sp: SubPlanData & { id: string }) => {
    const base = activePlan?.discountPercent ? getDiscountedPrice(sp) : sp.price
    return base * (activePlan?.durationMonths || 1)
  }

  const periodLabel: Record<number, string> = { 1: 'Monthly', 3: 'Quarterly', 6: 'Half Year', 12: 'Yearly' }
  const periodShort: Record<number, string> = { 1: 'mo', 3: 'qr', 6: 'half yr', 12: 'yr' }
  const getPeriodLabel = (m: number) => periodLabel[m] || `${m} Months`
  const getPeriodShort = (m: number) => periodShort[m] || `${m}mo`

  const formatPrice = (price: number) => `GH₵ ${price.toLocaleString()}`

  const handleChoosePlan = (sp: SubPlanData & { id: string }) => {
    setSelectedSubPlan(sp)
    if (activePlan) {
      onSelectPlan(activePlan)
    }
  }

  return (
    <>
      <h2 style={{ textAlign: 'center', marginBottom: '8px' }}>Choose a Subscription Plan</h2>
      <p style={{ textAlign: 'center', color: '#6b7280', marginBottom: '32px' }}>
        Select your billing preference and tier.
        {bestDiscountPlan && bestDiscountPlan.discountPercent > 0 && (
          <> Switch to {getPeriodLabel(bestDiscountPlan.durationMonths)} and save up to {bestDiscountPlan.discountPercent}%.</>
        )}
      </p>

      <div className="billing-toggle-wrap">
        <div className="billing-toggle">
          {availablePeriods.length > 0 ? availablePeriods.map(m => {
            const plan = plans.find(p => p.durationMonths === m)
            const isActive = billingPeriod === m
            return (
              <button key={m}
                onClick={() => setBillingPeriod(m)}
                className={isActive ? 'active' : ''}
              >
                {getPeriodLabel(m)}
                {plan && plan.discountPercent > 0 && (
                  <span className="save-badge">
                    Save {plan.discountPercent}%
                  </span>
                )}
              </button>
            )
          }) : (
            <span style={{ padding: '10px 20px', color: '#6b7280', fontSize: '0.85rem' }}>No billing periods available</span>
          )}
        </div>
      </div>

      {displaySubPlans.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#6b7280', padding: '40px 0' }}>
          No plans available for {getPeriodLabel(billingPeriod)} billing. Please check back later.
        </p>
      ) : (
        <div className="plans-grid">
          {displaySubPlans.map(sp => {
            const featured = sp.name === 'Premium' || sp.name === 'Standard'
            const features = tierFeatures[sp.name] || sp.features
            return (
              <div
                key={sp.id}
                className={`plan-card ${selectedSubPlan?.id === sp.id ? 'selected' : ''}`}
                onClick={() => handleChoosePlan(sp)}
                style={{
                  position: 'relative',
                  border: selectedSubPlan?.id === sp.id ? '2px solid #008f37' : '1px solid #e5e7eb',
                  transform: selectedSubPlan?.id === sp.id ? 'scale(1.02)' : 'none',
                  transition: 'all .2s',
                  cursor: 'pointer',
                  overflow: 'visible',
                }}
              >
                {featured && activePlan && activePlan.discountPercent > 0 && (
                  <div style={{
                    position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)',
                    background: 'linear-gradient(135deg, #008f37, #00b848)',
                    color: '#fff', padding: '4px 16px', borderRadius: '20px',
                    fontSize: '0.75rem', fontWeight: 700, whiteSpace: 'nowrap',
                  }}>
                    Best Value
                  </div>
                )}
                <div style={{ padding: '32px 24px 24px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <h3 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>{sp.name}</h3>
                  <p style={{ color: '#6b7280', fontSize: '0.85rem', marginBottom: '20px', minHeight: '40px' }}>
                    {sp.description || `Up to ${sp.seatCapacity} seats`}
                  </p>
                  <div style={{ marginBottom: '20px' }}>
                    {activePlan?.discountPercent ? (
                      <>
                        <span style={{ fontSize: '2rem', fontWeight: 800, color: '#1a2332' }}>
                          {formatPrice(getPeriodTotal(sp))}
                        </span>
                        <span style={{ fontSize: '0.85rem', color: '#9ca3af', marginLeft: '8px' }}>
                          /{getPeriodShort(activePlan.durationMonths)}
                        </span>
                        <div style={{ marginTop: '4px' }}>
                          <span style={{
                            fontSize: '0.85rem', color: '#9ca3af', textDecoration: 'line-through', marginRight: '8px',
                          }}>
                            {formatPrice(sp.price * activePlan.durationMonths)}/{getPeriodShort(activePlan.durationMonths)}
                          </span>
                          <span style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: 600 }}>
                            Save {formatPrice(sp.price * activePlan.durationMonths - getPeriodTotal(sp))}/{getPeriodShort(activePlan.durationMonths)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: '2rem', fontWeight: 800, color: '#1a2332' }}>
                          {formatPrice(sp.price * activePlan.durationMonths)}
                        </span>
                        <span style={{ fontSize: '0.85rem', color: '#9ca3af', marginLeft: '8px' }}>
                          /{getPeriodShort(activePlan.durationMonths)}
                        </span>
                      </>
                    )}
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="#008f37" strokeWidth="2" width="16" height="16">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" />
                      </svg>
                      <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Up to {sp.seatCapacity} seats</span>
                    </div>
                  </div>
                  <ul className="plan-features" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                    {features.slice(0, 5).map((f, idx) => (
                      <li key={idx} style={{
                        padding: '4px 0', fontSize: '0.85rem', color: '#4b5563',
                        display: 'flex', alignItems: 'center', gap: '8px',
                      }}>
                        {f}
                      </li>
                    ))}
                    {features.length > 5 && (
                      <li style={{ padding: '4px 0', fontSize: '0.8rem', color: '#9ca3af' }}>
                        +{features.length - 5} more features
                      </li>
                    )}
                  </ul>
                  <button
                    className="subscribe-cta"
                    style={{ marginTop: '24px', width: '100%' }}
                    onClick={(e) => { e.stopPropagation(); handleChoosePlan(sp) }}
                  >
                    {selectedSubPlan?.id === sp.id ? 'Selected' : `Select ${sp.name}`}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Feature Comparison Table */}
      {displaySubPlans.length > 1 && (
        <div style={{ marginTop: '48px' }}>
          <h3 style={{ textAlign: 'center', marginBottom: '24px' }}>Compare Plans</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{
              width: '100%', borderCollapse: 'separate', borderSpacing: '0',
              fontSize: '0.85rem',
            }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '12px 16px', borderBottom: '2px solid #e5e7eb', fontWeight: 700 }}>Features</th>
                  {displaySubPlans.map(sp => (
                    <th key={sp.id} style={{ textAlign: 'center', padding: '12px 16px', borderBottom: '2px solid #e5e7eb', fontWeight: 700 }}>
                      {sp.name}
                      <div style={{ fontWeight: 400, color: '#6b7280', fontSize: '0.8rem', marginTop: '2px' }}>
                        {formatPrice(activePlan?.discountPercent ? getPeriodTotal(sp) : sp.price * (activePlan?.durationMonths || 1))}/{getPeriodShort(activePlan?.durationMonths || 1)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allFeatures.map(f => (
                  <tr key={f}>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid #f3f4f6', color: '#374151' }}>{f}</td>
                    {displaySubPlans.map(sp => {
                      const features = tierFeatures[sp.name] || sp.features
                      const has = features.includes(f)
                      return (
                        <td key={sp.id} style={{ textAlign: 'center', padding: '10px 16px', borderBottom: '1px solid #f3f4f6' }}>
                          {has ? (
                            <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" width="20" height="20" style={{ margin: '0 auto' }}>
                              <path d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <span style={{ color: '#d1d5db', fontSize: '1.2rem' }}>&mdash;</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
