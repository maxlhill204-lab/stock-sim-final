"use client";

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import { doc, getDoc, getFirestore, setDoc, type Firestore } from "firebase/firestore";
import { migrateState } from "./simulator-storage";
import type { SimulatorState } from "./types";

type FirebaseClients = {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
};

export function firebaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  );
}

export function getFirebaseClients(): FirebaseClients | null {
  if (!firebaseConfigured()) return null;
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    });
  return { app, auth: getAuth(app), db: getFirestore(app) };
}

export function listenForUser(callback: (user: User | null) => void) {
  const clients = getFirebaseClients();
  if (!clients) return () => {};
  return onAuthStateChanged(clients.auth, callback);
}

export async function signInSimulator(email: string, password: string) {
  const clients = requireFirebase();
  await signInWithEmailAndPassword(clients.auth, email, password);
}

export async function signUpSimulator(email: string, password: string) {
  const clients = requireFirebase();
  await createUserWithEmailAndPassword(clients.auth, email, password);
}

export async function signOutSimulator() {
  const clients = getFirebaseClients();
  if (clients) await signOut(clients.auth);
}

export async function readCloudState(userId: string): Promise<SimulatorState | null> {
  const clients = requireFirebase();
  const snapshot = await getDoc(accountRef(clients.db, userId));
  if (!snapshot.exists()) return null;
  return migrateState(snapshot.data() as Partial<SimulatorState>, "firestore");
}

export async function writeCloudState(userId: string, state: SimulatorState) {
  const clients = requireFirebase();
  await setDoc(accountRef(clients.db, userId), migrateState({ ...state, updatedAt: new Date().toISOString() }, "firestore"), { merge: true });
}

function accountRef(db: Firestore, userId: string) {
  return doc(db, "paperTrailAccounts", userId);
}

function requireFirebase() {
  const clients = getFirebaseClients();
  if (!clients) throw new Error("Firebase is not configured. Add NEXT_PUBLIC_FIREBASE_* environment variables to enable cloud saving.");
  return clients;
}
