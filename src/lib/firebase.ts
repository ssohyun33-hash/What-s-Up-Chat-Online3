import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDnHQEcqgC0y8XH4tWiegbf6_0jGkPkruM",
  authDomain: "chocloate-talk.firebaseapp.com",
  projectId: "chocloate-talk",
  storageBucket: "chocloate-talk.firebasestorage.app",
  messagingSenderId: "880891280350",
  appId: "1:880891280350:web:e2b126e11e2459f1317b4f",
  measurementId: "G-PQL6PCGX64"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const storage = getStorage(app);
const googleProvider = new GoogleAuthProvider();

export { app, auth, db, storage, googleProvider };
