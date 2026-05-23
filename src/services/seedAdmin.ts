import { createUserWithEmailAndPassword } from 'firebase/auth'
import { doc, setDoc, Timestamp } from 'firebase/firestore'
import { auth, db } from '../firebase'

const ADMIN_UID = '0kt89Ywc2fNpSTxqL9wEYw6SZ7J3'
const ADMIN_EMAIL = 'michaelquaice60@gmail.com'
const ADMIN_PASSWORD = 'admin123'

export async function seedAdminAccount(): Promise<{ success: boolean; message: string }> {
  try {
    await createUserWithEmailAndPassword(auth, ADMIN_EMAIL, ADMIN_PASSWORD)
  } catch (err: any) {
    if (err.code !== 'auth/email-already-in-use') {
      return { success: false, message: err.message || 'Failed to create admin account.' }
    }
  }

  try {
    await setDoc(doc(db, 'users', ADMIN_UID), {
      uid: ADMIN_UID,
      email: ADMIN_EMAIL,
      role: 'admin',
      displayName: 'Michael Quaicoe',
      createdAt: Timestamp.now(),
      createdBy: 'system',
    })
    return { success: true, message: 'Admin account ready. You can now sign in.' }
  } catch (err: any) {
    return { success: false, message: err.message || 'Failed to create admin record.' }
  }
}
