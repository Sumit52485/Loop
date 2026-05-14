import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, getDocs, query, where, addDoc, updateDoc, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAjrRrKXpSb5ACi2zdgaMDwzVlTLY8fTXk",
  authDomain: "loop-5f33a.firebaseapp.com",
  projectId: "loop-5f33a",
  storageBucket: "loop-5f33a.firebasestorage.app",
  messagingSenderId: "823483612052",
  appId: "1:823483612052:web:4f32e726025354e04aad81",
  measurementId: "G-KJDLVY5DH3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export { 
    app, 
    auth, 
    db, 
    googleProvider,
    signInWithPopup,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged, 
    signOut,
    doc, 
    setDoc, 
    getDoc, 
    collection, 
    getDocs, 
    query, 
    where, 
    addDoc, 
    updateDoc,
    orderBy
};
