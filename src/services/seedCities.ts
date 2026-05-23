import { getDocs, collection } from 'firebase/firestore'
import { db } from '../firebase'
import { addCity } from './firestore'

const ALL_CITIES = [
  'Accra', 'Kumasi', 'Takoradi', 'Tamale', 'Cape Coast',
  'Tema', 'Ho', 'Koforidua', 'Sunyani', 'Bolgatanga',
  'Wa', 'Techiman', 'Nkawkaw', 'Winneba', 'Akosombo'
]

export async function seedCities(): Promise<{ added: number; skipped: number }> {
  const snap = await getDocs(collection(db, 'cities'))
  const existing = new Set(snap.docs.map(d => d.data().name.toLowerCase()))

  let added = 0
  let skipped = 0

  for (const name of ALL_CITIES) {
    if (existing.has(name.toLowerCase())) {
      skipped++
    } else {
      await addCity(name)
      added++
    }
  }

  return { added, skipped }
}
