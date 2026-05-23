const API_KEY = 'AIzaSyCDP1IRXR1911hF3Aq-JqAyuqqNdjSIKuk'
const PROJECT_ID = 'kts-sms'
const AUTH_URL = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`
const SIGN_IN_URL = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`

async function createAuthUser(email, password) {
  const res = await fetch(AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  })
  const data = await res.json()
  if (data.error) {
    if (data.error.message === 'EMAIL_EXISTS') {
      console.log(`  -> User ${email} already exists, signing in...`)
      const signInRes = await fetch(SIGN_IN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      })
      const signInData = await signInRes.json()
      if (signInData.error) throw new Error(`Sign-in failed: ${signInData.error.message}`)
      return signInData
    }
    throw new Error(`Auth error: ${data.error.message}`)
  }
  return data
}

async function firestoreAdd(collection, fields, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}`
  const body = { fields: {} }
  for (const [key, value] of Object.entries(fields)) {
    body.fields[key] = value
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (data.error) throw new Error(`Firestore error: ${data.error.message} - ${JSON.stringify(data.error)}`)
  return data
}

async function firestoreSet(collection, docId, fields, idToken) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${docId}`
  const body = { fields: {} }
  for (const [key, value] of Object.entries(fields)) {
    body.fields[key] = value
  }
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Authorization': `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (data.error) throw new Error(`Firestore error: ${data.error.message} - ${JSON.stringify(data.error)}`)
  return data
}

function s(v) { return { stringValue: v } }
function b(v) { return { booleanValue: v } }
function n(v) { return { integerValue: String(v) } }
function t(d) { return { timestampValue: d } }

async function main() {
  console.log('=== Creating Super Admin ===')
  const sa = await createAuthUser('superadmin@mondford.com', 'admin123')
  console.log(`  UID: ${sa.localId}`)
  const saToken = sa.idToken

  console.log('=== Creating user doc for Super Admin ===')
  await firestoreSet('users', sa.localId, {
    uid: s(sa.localId), email: s('superadmin@mondford.com'), role: s('super_admin'),
    displayName: s('Super Admin'), isActive: b(true), createdBy: s('system'),
    createdAt: t('2026-05-21T00:00:00Z'),
  }, saToken)
  console.log('  Done')

  console.log('\n=== Creating Organization via Super Admin ===')
  const org1 = await firestoreAdd('organizations', {
    name: s('Mondford Corp'), address: s('123 Accra Business District'),
    contactEmail: s('info@mondfordcorp.com'), contactPhone: s('+233501234567'),
    industry: s('Transportation'), employeeCount: n(50),
    adminUid: s(sa.localId), uniqueId: s('ORG-ABCD1'),
    isActive: b(true), setupComplete: b(true),
    createdAt: t('2026-05-21T00:00:00Z'),
  }, saToken)
  const org1Id = org1.name.split('/').pop()
  console.log(`  Org ID: ${org1Id}, Unique ID: ORG-ABCD1`)

  console.log('\n=== Creating Organization via Subscribe flow ===')
  const subEmail = 'subscribe@testorg.com'
  const subPw = 'test1234'
  const subUser = await createAuthUser(subEmail, subPw)
  console.log(`  UID: ${subUser.localId}`)

  await firestoreSet('users', subUser.localId, {
    uid: s(subUser.localId), email: s(subEmail), role: s('admin'),
    displayName: s('Subscribe Test Org'), isActive: b(true),
    orgId: s(''), createdAt: t('2026-05-21T00:00:00Z'), createdBy: s('self'),
  }, saToken)

  const org2 = await firestoreAdd('organizations', {
    name: s('Subscribe Test Org'), address: s('456 Kumasi Road'),
    contactEmail: s(subEmail), contactPhone: s('+233509876543'),
    industry: s('Logistics'), employeeCount: n(25),
    adminUid: s(subUser.localId), uniqueId: s('ORG-XYZ99'),
    isActive: b(true), setupComplete: b(true),
    createdAt: t('2026-05-21T00:00:00Z'),
  }, saToken)
  const org2Id = org2.name.split('/').pop()
  console.log(`  Org ID: ${org2Id}, Unique ID: ORG-XYZ99`)

  console.log('  Updating orgId on user doc...')
  await firestoreSet('users', subUser.localId, {
    orgId: s(org2Id),
  }, saToken)

  console.log('\n=== Creating Subscription for Subscribe Test Org ===')
  await firestoreAdd('subscriptions', {
    orgId: s(org2Id), planId: s('manual-plan'), planName: s('Standard'),
    subPlanId: s('manual-sub-plan'), busId: s(''), busName: s(''), seats: n(40),
    totalAmount: n(599), durationMonths: n(1),
    startDate: t('2026-05-21T00:00:00Z'), endDate: t('2026-06-21T00:00:00Z'),
    status: s('active'), paymentStatus: s('paid'),
    createdAt: t('2026-05-21T00:00:00Z'),
  }, saToken)

  console.log('\n=== Creating Employee under Subscribe Test Org ===')
  const empEmail = 'employee@testorg.com'
  const empPw = 'emp1234'
  const empUser = await createAuthUser(empEmail, empPw)
  console.log(`  Employee UID: ${empUser.localId}`)

  await firestoreSet('users', empUser.localId, {
    uid: s(empUser.localId), email: s(empEmail), role: s('org_staff'),
    displayName: s('John Employee'), isActive: b(true),
    orgId: s(org2Id), createdAt: t('2026-05-21T00:00:00Z'), createdBy: s(org2Id),
  }, saToken)

  await firestoreAdd('employees', {
    orgId: s(org2Id), fullName: s('John Employee'), employeeId: s('EMP-001'),
    phone: s('+233501234568'), email: s(empEmail), homeAddress: s('789 Kumasi Residential Area'),
    shiftTime: s('Morning (6AM-2PM)'), isActive: b(true),
    createdAt: t('2026-05-21T00:00:00Z'),
  }, saToken)
  console.log('  Employee created: John Employee (EMP-001)')

  console.log('\n=== Verifying by reading back data ===')
  const readRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/organizations`,
    { headers: { 'Authorization': `Bearer ${saToken}` } }
  )
  const readData = await readRes.json()
  const orgCount = readData.documents ? readData.documents.length : 0
  console.log(`  Organizations in DB: ${orgCount}`)

  const empRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/employees`,
    { headers: { 'Authorization': `Bearer ${saToken}` } }
  )
  const empData = await empRes.json()
  const empCount = empData.documents ? empData.documents.length : 0
  console.log(`  Employees in DB: ${empCount}`)

  console.log('\n========================================')
  console.log('DATABASE IS WORKING!')
  console.log('========================================')
  console.log('\n=== ACCOUNTS CREATED ===')
  console.log('  Super Admin:     superadmin@mondford.com / admin123')
  console.log('  Subscribe Org:   subscribe@testorg.com / test1234')
  console.log('  Employee:        employee@testorg.com / emp1234')
  console.log('\n=== ORGANIZATIONS ===')
  console.log('  1. Mondford Corp (by Super Admin)    -> ORG-ABCD1')
  console.log('  2. Subscribe Test Org (via subscribe) -> ORG-XYZ99')
  console.log('\n=== EMPLOYEE ===')
  console.log('  John Employee (EMP-001) under Subscribe Test Org')
  console.log('\nAccess admin panel at: http://localhost:5173/admin')
  console.log('Access subscribe at:   http://localhost:5173/subscribe')
  console.log('Access org portal at:  http://localhost:5173/org/login (ORG-XYZ99 + subscribe@testorg.com)')
}

main().catch(err => {
  console.error('FAILED:', err.message)
  process.exit(1)
})
