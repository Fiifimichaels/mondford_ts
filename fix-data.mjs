const API_KEY = 'AIzaSyCDP1IRXR1911hF3Aq-JqAyuqqNdjSIKuk'
const PROJECT_ID = 'kts-sms'
const SIGN_IN_URL = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`

async function getToken() {
  const res = await fetch(SIGN_IN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'superadmin@mondford.com', password: 'admin123', returnSecureToken: true }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.idToken;
}

async function main() {
  const token = await getToken();
  console.log('Logged in as super admin');

  // Fetch all subscriptions
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/subscriptions`,
    { headers: { 'Authorization': `Bearer ${token}` } }
  );
  const data = await res.json();
  if (!data.documents) { console.log('No subscriptions found'); return; }

  console.log(`Found ${data.documents.length} subscriptions`);
  for (const doc of data.documents) {
    const id = doc.name.split('/').pop();
    const fields = doc.fields || {};
    const totalAmount = fields.totalAmount;

    // Check if totalAmount is a string instead of integer
    if (totalAmount && totalAmount.stringValue !== undefined) {
      const val = parseInt(totalAmount.stringValue, 10) || 0;
      console.log(`  Fixing subscription ${id}: totalAmount was string "${totalAmount.stringValue}" -> now ${val}`);
      
      // Update with proper integer type
      await fetch(
        `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/subscriptions/${id}`,
        {
          method: 'PATCH',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: { totalAmount: { integerValue: String(val) } } }),
        }
      );
    } else if (totalAmount && totalAmount.integerValue !== undefined) {
      console.log(`  OK: subscription ${id} totalAmount is integer ${totalAmount.integerValue}`);
    }
  }

  console.log('\nDone. Data types fixed.');
}

main().catch(err => { console.error(err); process.exit(1); });
