import { doc, setDoc, Timestamp } from 'firebase/firestore'
import { db } from '../firebase'

export async function createAdminDocument() {
  const uid = '0kt89Ywc2fNpSTxqL9wEYw6SZ7J3'
  await setDoc(doc(db, 'users', uid), {
    uid,
    email: 'michaelquaicoe60@gmail.com',
    role: 'admin',
    displayName: 'Michael Quaicoe',
    createdAt: Timestamp.now(),
    createdBy: 'system',
  })
  console.log('Admin document created successfully!')
}
