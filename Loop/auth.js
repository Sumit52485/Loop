import { auth, googleProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, db, doc, getDoc, setDoc } from './firebase-config.js';

document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    const toggleLinks = document.querySelectorAll('.toggle-auth');
    
    // Check if already logged in
    onAuthStateChanged(auth, (user) => {
        if (user) {
            window.location.href = 'index.html';
        }
    });

    // Toggle Forms
    toggleLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = e.target.getAttribute('data-target');
            if (targetId === 'signupForm') {
                loginForm.classList.remove('active');
                loginForm.classList.add('hidden');
                signupForm.classList.remove('hidden');
                signupForm.classList.add('active');
            } else {
                signupForm.classList.remove('active');
                signupForm.classList.add('hidden');
                loginForm.classList.remove('hidden');
                loginForm.classList.add('active');
            }
        });
    });

    // Password Visibility
    document.querySelectorAll('.btn-toggle-password').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const input = e.currentTarget.previousElementSibling;
            const icon = e.currentTarget.querySelector('i');
            if (input.type === 'password') {
                input.type = 'text';
                icon.setAttribute('data-lucide', 'eye-off');
            } else {
                input.type = 'password';
                icon.setAttribute('data-lucide', 'eye');
            }
            lucide.createIcons();
        });
    });

    async function handleUserLoginSetup(user, nameInput = null) {
        // Check if user exists in Firestore
        const userRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
            // Create new default user profile
            await setDoc(userRef, {
                name: nameInput || user.displayName || "New User",
                email: user.email,
                phone: "",
                trustScore: 85,
                createdAt: new Date().toISOString()
            });
            
            // Set initial balance
            await setDoc(doc(db, 'balances', user.uid), {
                user_id: user.uid,
                outstanding: 0,
                available: 1000,
                limit: 1000
            });
        }
        window.location.href = 'index.html';
    }

    // Google Sign In
    async function handleGoogleLogin(e) {
        e.preventDefault();
        try {
            const result = await signInWithPopup(auth, googleProvider);
            await handleUserLoginSetup(result.user);
        } catch (error) {
            console.error(error);
            alert("Google Sign-In failed.");
        }
    }
    document.getElementById('googleLoginBtn').addEventListener('click', handleGoogleLogin);
    document.getElementById('googleSignupBtn').addEventListener('click', handleGoogleLogin);

    // Email Login
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const pass = document.getElementById('loginPassword').value;
        const btn = document.getElementById('loginBtn');
        
        btn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Signing In...';
        lucide.createIcons();
        btn.disabled = true;

        try {
            const result = await signInWithEmailAndPassword(auth, email, pass);
            await handleUserLoginSetup(result.user);
        } catch (error) {
            console.error(error);
            alert("Login failed. Check your email and password.");
            btn.innerHTML = 'Sign In';
            btn.disabled = false;
        }
    });

    // Email Signup
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('signupName').value;
        const email = document.getElementById('signupEmail').value;
        const pass = document.getElementById('signupPassword').value;
        const btn = document.getElementById('signupBtn');
        
        btn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Creating...';
        lucide.createIcons();
        btn.disabled = true;

        try {
            const result = await createUserWithEmailAndPassword(auth, email, pass);
            await handleUserLoginSetup(result.user, name);
        } catch (error) {
            console.error(error);
            alert("Signup failed: " + error.message);
            btn.innerHTML = 'Create Account';
            btn.disabled = false;
        }
    });
});
