import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import heroBg from '../assets/hero.jpg'
import SEO from '../components/SEO'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase'
import {
  getUserRole,
  getHireServices,
  snapshotToArray,
  type HireServiceData,
  getSubscriptionPlans,
  type SubscriptionPlanData,
  getSubPlans,
  type SubPlanData,
  getAllSubscriptions
} from '../services/firestore'

import PlanSelectionStep from './subscribe/PlanSelectionStep'
import BusSelectionStep from './subscribe/BusSelectionStep'
import RegisterStep from './subscribe/RegisterStep'
import SuccessStep from './subscribe/SuccessStep'

const STEPS = ['Plan', 'Bus', 'Register', 'Pay']

const CACHE = {
  buses: { key: 'sub_buses', ttl: 10 * 60 * 1000 },
  plans: { key: 'sub_plans', ttl: 10 * 60 * 1000 },
  subPlans: { key: 'sub_subplans', ttl: 10 * 60 * 1000 },
  subs: { key: 'sub_subs', ttl: 5 * 60 * 1000 },
}

function getCached<T>(key: string, ttl: number): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const { data, time } = JSON.parse(raw)
    if (Date.now() - time > ttl) return null
    return data as T
  } catch { return null }
}

function setCached(key: string, data: unknown) {
  try { localStorage.setItem(key, JSON.stringify({ data, time: Date.now() })) } catch { /* ignore */ }
}

function SubscribePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const stepParam = searchParams.get('step')
  const step = stepParam ? parseInt(stepParam, 10) || 0 : 0

  const setStep = (newStep: number) => {
    setSearchParams({ step: String(newStep) })
  }

  const cachedBuses = getCached<(HireServiceData & { id: string })[]>(CACHE.buses.key, CACHE.buses.ttl)
  const cachedPlans = getCached<(SubscriptionPlanData & { id: string })[]>(CACHE.plans.key, CACHE.plans.ttl)
  const cachedSubPlans = getCached<(SubPlanData & { id: string })[]>(CACHE.subPlans.key, CACHE.subPlans.ttl)

  const [buses, setBuses] = useState<(HireServiceData & { id: string })[]>(cachedBuses ?? [])
  const [plans, setPlans] = useState<(SubscriptionPlanData & { id: string })[]>(cachedPlans ?? [])
  const [subPlans, setSubPlans] = useState<(SubPlanData & { id: string })[]>(cachedSubPlans ?? [])
  const [selectedPlan, setSelectedPlan] = useState<(SubscriptionPlanData & { id: string }) | null>(null)
  const [selectedSubPlan, setSelectedSubPlan] = useState<(SubPlanData & { id: string }) | null>(null)
  const [selectedBus, setSelectedBus] = useState<(HireServiceData & { id: string }) | null>(null)
  const [billingPeriod, setBillingPeriod] = useState<number>(0)
  const [payLaterMode, setPayLaterMode] = useState(false)
  const [createdOrgId, setCreatedOrgId] = useState<string | null>(null)

  useEffect(() => {
    setSelectedSubPlan(null)
  }, [billingPeriod])

  useEffect(() => {
    if (step > 0 && !selectedSubPlan) {
      setStep(0)
    }
  }, [step, selectedSubPlan])

  useEffect(() => {
    if (plans.length > 0 && billingPeriod === 0) {
      const durations = [...new Set(plans.map(p => p.durationMonths))].sort((a, b) => a - b)
      setBillingPeriod(durations[0])
    }
  }, [plans, billingPeriod])

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => {
      if (u) {
        getUserRole(u.uid).then(role => {
          if (role === 'admin') {
            navigate('/org/admin/dashboard', { replace: true })
          }
        }).catch(() => {})
      }
    })

    const fetchAll = async () => {
      try {
        const [busesSnap, subs] = await Promise.all([
          getHireServices(),
          getAllSubscriptions()
        ])
        const takenBusIds = new Set(
          subs.filter(s => s.status === 'active' || s.status === 'pending').map(s => s.busId).filter(Boolean)
        )
        const allBuses = snapshotToArray<HireServiceData>(busesSnap)
        const active = allBuses.filter(x => x.isActive && !takenBusIds.has(x.id))
        setBuses(active)
        setCached(CACHE.buses.key, active)
        setCached(CACHE.subs.key, subs)
      } catch (e) {
        console.error('Failed to load buses:', e)
      }
    }

    const fetchPlans = async () => {
      try {
        const p = await getSubscriptionPlans()
        setPlans(p)
        setCached(CACHE.plans.key, p)
      } catch (e) {
        console.error('Failed to load plans:', e)
      }
    }

    const fetchSubPlans = async () => {
      try {
        const sp = await getSubPlans()
        setSubPlans(sp)
        setCached(CACHE.subPlans.key, sp)
      } catch (e) {
        console.error('Failed to load sub plans:', e)
      }
    }

    fetchAll()
    fetchPlans()
    fetchSubPlans()
    return unsub
  }, [navigate])

  const activePlan = plans.find(p => p.durationMonths === billingPeriod) || plans[0]

  const getDiscountedPrice = (sp: SubPlanData & { id: string }) => {
    if (!activePlan || !activePlan.discountPercent) return sp.price
    return Math.round(sp.price * (1 - activePlan.discountPercent / 100))
  }

  const getPeriodTotal = (sp: SubPlanData & { id: string }) => {
    const base = activePlan?.discountPercent ? getDiscountedPrice(sp) : sp.price
    return base * (activePlan?.durationMonths || 1)
  }

  const totalPrice = selectedSubPlan ? getPeriodTotal(selectedSubPlan) : 0

  return (
    <>
      <SEO title="Employee Transport Subscription Plans Ghana" description="Subscribe to dedicated employee bus transport for your organization. Monthly, quarterly, half-year, and yearly plans with employee dashboard, QR attendance, and SMS notifications." path="/subscribe" />
      <div className="page-wrapper">
        <section className="page-hero" style={{
          background: `linear-gradient(135deg, rgba(0,143,55,.55), rgba(0,120,46,.65), rgba(0,107,40,.7)), url(${heroBg})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
        }}>
          <div className="page-hero-overlay" />
          <div className="page-hero-content">
            <h1>Subscribe for Employee Transport</h1>
            <p>Choose a plan, select a bus, and provide transport for your workforce</p>
          </div>
        </section>

        <section className="subscribe-section">
          <div className="subscribe-container">
            <div style={{ textAlign: 'center', marginBottom: '16px' }}>
              <Link to="/org/login" style={{ fontSize: '0.85rem', color: '#008f37', textDecoration: 'none', fontWeight: 500 }}>
                Already have an account? Sign in →
              </Link>
            </div>
            <div className="subscribe-progress">
              {STEPS.map((s, i) => (
                <div key={s} className={`progress-step ${i < step ? 'done' : ''} ${i === step ? 'active' : ''}`}>
                  <div className="progress-circle">{i < step ? '✓' : i + 1}</div>
                  <span className="progress-label">{s}</span>
                </div>
              ))}
            </div>

            {step === 0 && (
              <PlanSelectionStep
                plans={plans}
                subPlans={subPlans}
                selectedSubPlan={selectedSubPlan}
                setSelectedSubPlan={setSelectedSubPlan}
                billingPeriod={billingPeriod}
                setBillingPeriod={setBillingPeriod}
                onSelectPlan={(chosenPlan) => {
                  setSelectedPlan(chosenPlan)
                  setStep(1)
                }}
              />
            )}

            {step === 1 && (
              <BusSelectionStep
                buses={buses}
                selectedBus={selectedBus}
                onSelectBus={setSelectedBus}
                onNext={() => setStep(2)}
                onBack={() => setStep(0)}
                selectedPlan={selectedPlan}
                selectedSubPlan={selectedSubPlan}
                totalPrice={totalPrice}
              />
            )}

            {step === 2 && (
              <RegisterStep
                selectedPlan={selectedPlan}
                selectedSubPlan={selectedSubPlan}
                selectedBus={selectedBus}
                billingPeriod={billingPeriod}
                totalPrice={totalPrice}
                onBack={() => setStep(1)}
                onRegisterSuccess={(payLater, orgId) => {
                  setPayLaterMode(payLater)
                  setCreatedOrgId(orgId || null)
                  setStep(3)
                }}
              />
            )}

            {step === 3 && (
              <SuccessStep
                payLaterMode={payLaterMode}
                createdOrgId={createdOrgId}
                selectedPlan={selectedPlan}
                selectedSubPlan={selectedSubPlan}
                selectedBus={selectedBus}
                billingPeriod={billingPeriod}
                totalPrice={totalPrice}
              />
            )}
          </div>
        </section>
      </div>
    </>
  )
}

export default SubscribePage
