import { getDocs, collection, addDoc, Timestamp } from 'firebase/firestore'
import { db } from '../firebase'

const FALLBACK_TERMINALS = [
  { name: 'Accra Main Terminal', city: 'Accra', address: 'Ring Road West, Industrial Area', phone: '+233 30 123 4567' },
  { name: 'Kumasi City Terminal', city: 'Kumasi', address: 'Adum, Oforikrom', phone: '+233 32 123 4567' },
  { name: 'Takoradi Terminal', city: 'Takoradi', address: 'Market Circle', phone: '+233 31 123 4567' },
  { name: 'Tamale Terminal', city: 'Tamale', address: 'Central Bus Station', phone: '+233 37 123 4567' },
  { name: 'Cape Coast Terminal', city: 'Cape Coast', address: 'New Bus Station, Kotokuraba', phone: '+233 33 123 4567' },
  { name: 'Tema Terminal', city: 'Tema', address: 'Community 1, Near Meridian Hotel', phone: '+233 30 123 8901' },
  { name: 'Ho Terminal', city: 'Ho', address: 'Main Lorry Station', phone: '+233 36 123 4567' },
  { name: 'Sunyani Terminal', city: 'Sunyani', address: 'Dumas Hotel Area', phone: '+233 35 123 4567' },
]

export async function seedTerminals() {
  const snap = await getDocs(collection(db, 'terminals'))
  const existing = new Set(snap.docs.map(d => d.data().name.toLowerCase()))

  let added = 0
  let skipped = 0

  for (const t of FALLBACK_TERMINALS) {
    if (existing.has(t.name.toLowerCase())) {
      skipped++
    } else {
      await addDoc(collection(db, 'terminals'), { ...t, createdAt: Timestamp.now() })
      added++
    }
  }

  return { added, skipped }
}
