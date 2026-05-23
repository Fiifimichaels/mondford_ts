import { getDocs, collection, addDoc, Timestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { getAllSubscriptionPlans } from './firestore'

export async function seedSubPlans(): Promise<{ added: number; skipped: number }> {
  const snap = await getDocs(collection(db, 'sub_plans'))
  const existing = new Set(snap.docs.map(d => d.data().name.toLowerCase()))

  // Get subscription plans to link to
  const plans = await getAllSubscriptionPlans()
  if (!plans.length) {
    throw new Error('No subscription plans found. Please seed subscription plans first.')
  }

  const firstPlanId = plans[0].id

  const subPlansData = [
    {
      subscriptionPlanId: firstPlanId,
      name: 'Basic',
      description: 'Essential features for small teams',
      price: 299,
      seatCapacity: 20,
      features: [
        'Dedicated bus for your staff',
        'Route planning included',
        'Employee management dashboard'
      ],
      isActive: true
    },
    {
      subscriptionPlanId: firstPlanId,
      name: 'Standard',
      description: 'Full features for growing organizations',
      price: 599,
      seatCapacity: 40,
      features: [
        'Dedicated bus for your staff',
        'Route planning included',
        'Employee management dashboard',
        'Driver assignment'
      ],
      isActive: true
    },
    {
      subscriptionPlanId: firstPlanId,
      name: 'Premium',
      description: 'Advanced features with priority support',
      price: 999,
      seatCapacity: 60,
      features: [
        'Dedicated bus for your staff',
        'Route planning included',
        'Employee management dashboard',
        'Driver assignment',
        'Cancel anytime'
      ],
      isActive: true
    },
  ]

  let added = 0
  let skipped = 0

  for (const sp of subPlansData) {
    if (existing.has(sp.name.toLowerCase())) {
      skipped++
    } else {
      await addDoc(collection(db, 'sub_plans'), { ...sp, createdAt: Timestamp.now() })
      added++
    }
  }

  return { added, skipped }
}
