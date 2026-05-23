import { doc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'

export async function seedSettings() {
  await Promise.all([
    setDoc(doc(db, 'settings', 'hubtel_payment'), {
      clientId: import.meta.env.VITE_HUBTEL_CLIENT_ID || 'r8R69rE',
      clientSecret: import.meta.env.VITE_HUBTEL_CLIENT_SECRET || '8d37ea24a4934fe59e00f6742d5d2292',
      merchantAccount: import.meta.env.VITE_HUBTEL_MERCHANT_ACCOUNT || '',
      updatedAt: new Date().toISOString(),
    }),
    setDoc(doc(db, 'settings', 'hubtel_sms'), {
      clientId: 'hhuqsqxz',
      clientSecret: 'xztbcutf',
      senderName: 'Mondford TS',
      updatedAt: new Date().toISOString(),
    }),
    setDoc(doc(db, 'settings', 'email'), {
      host: 'smtp.gmail.com',
      port: '587',
      user: 'isaacassignment3@gmail.com',
      pass: 'cnux hkkt evnx vbno',
      from: 'isaacassignment3@gmail.com',
      updatedAt: new Date().toISOString(),
    }),
  ])
  console.log('Settings seeded successfully!')
}
