import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyCDP1IRXR1911hF3Aq-JqAyuqqNdjSIKuk",
  authDomain: "kts-sms.firebaseapp.com",
  projectId: "kts-sms",
  storageBucket: "kts-sms.firebasestorage.app",
  messagingSenderId: "923598934471",
  appId: "1:923598934471:web:7ae0776b188606ce3bc9e2",
  measurementId: "G-KFW3G7TTT7",
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
const storage = getStorage(app);
const functions = getFunctions(app);

let analytics: ReturnType<typeof getAnalytics> | null = null;
isSupported().then((supported) => {
  if (supported) {
    analytics = getAnalytics(app);
  }
});

export { app, auth, db, storage, functions, analytics };
