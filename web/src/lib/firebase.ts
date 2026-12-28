import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  type Auth,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
}

let cachedApp: FirebaseApp | null = null
let cachedAuth: Auth | null = null

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  )
}

function getFirebaseAuth(): Auth {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase Authentication is not configured yet. Add VITE_FIREBASE_* keys to web/.env and restart the dev server.'
    )
  }
  if (!cachedApp) {
    cachedApp = getApps()[0] ?? initializeApp(firebaseConfig)
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp)
  }
  return cachedAuth
}

/**
 * Opens the Firebase Google Sign-In popup and returns the verified Firebase ID token
 * to be exchanged with the Django backend for platform JWTs.
 */
export async function signInWithGooglePopup(): Promise<string> {
  const auth = getFirebaseAuth()
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  const credential = await signInWithPopup(auth, provider)
  const idToken = await credential.user.getIdToken(true)
  if (!idToken) {
    throw new Error('Failed to retrieve Google identity token. Please try again.')
  }
  return idToken
}

/**
 * Signs in with Firebase native Email/Password auth and returns the Firebase ID token.
 */
export async function signInWithFirebaseEmail(email: string, password: string): Promise<string> {
  const auth = getFirebaseAuth()
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
  const idToken = await credential.user.getIdToken(true)
  if (!idToken) {
    throw new Error('Failed to retrieve authentication token. Please try again.')
  }
  return idToken
}

/**
 * Registers a native Email/Password user in Firebase Auth and returns the Firebase ID token.
 */
export async function registerWithFirebaseEmail(email: string, password: string): Promise<string> {
  const auth = getFirebaseAuth()
  const credential = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password)
  const idToken = await credential.user.getIdToken(true)
  if (!idToken) {
    throw new Error('Failed to retrieve authentication token. Please try again.')
  }
  return idToken
}
