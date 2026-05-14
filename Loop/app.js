import { auth, db, onAuthStateChanged, signOut, doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, addDoc, orderBy } from './firebase-config.js';

document.addEventListener('DOMContentLoaded', () => {
    let currentUser = null;
    let appState = {
        user: null,
        balance: null,
        transactions: [],
        loans: []
    };

    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            window.location.href = 'auth.html';
            return;
        }
        currentUser = user;
        await loadData();
        renderApp();
    });

    async function loadData() {
        const uid = currentUser.uid;
        
        // Load User Profile
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
            appState.user = userSnap.data();
        } else {
            // Failsafe default profile
            appState.user = { name: "User", trustScore: 85, phone: currentUser.phoneNumber };
        }

        // Load Balance
        const balanceRef = doc(db, 'balances', uid);
        const balanceSnap = await getDoc(balanceRef);
        if (balanceSnap.exists()) {
            appState.balance = balanceSnap.data();
        } else {
            appState.balance = { outstanding: 0, available: 1000, limit: 1000 };
        }

        // Load Loans
        const loansRef = collection(db, 'loans');
        const qLoans = query(loansRef, where("user_id", "==", uid));
        const loansSnap = await getDocs(qLoans);
        appState.loans = [];
        loansSnap.forEach(doc => {
            appState.loans.push({ id: doc.id, ...doc.data() });
        });

        // Load Transactions
        const txRef = collection(db, 'transactions');
        const qTx = query(txRef, where("user_id", "==", uid));
        const txSnap = await getDocs(qTx);
        appState.transactions = [];
        txSnap.forEach(doc => {
            appState.transactions.push({ id: doc.id, ...doc.data() });
        });
        
        // Sort transactions by date descending locally
        appState.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    // --- Formatters ---
    const formatCurrency = (amount) => `Rs.${parseFloat(amount).toFixed(2)}`;
    const formatDate = (isoString) => {
        if (!isoString) return '---';
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    };

    // --- DOM Elements ---
    const elDashOutstanding = document.getElementById('dashboard-outstanding-balance');
    const elDashNextDue = document.getElementById('dashboard-next-due');
    const elDashAvailable = document.getElementById('dashboard-available-credit');
    const elDashProgressBar = document.getElementById('dashboard-progress-bar');
    const elDashProgressText = document.getElementById('dashboard-progress-text');
    const elDashTxList = document.getElementById('dashboard-transactions-list');
    
    const elActiveLoans = document.getElementById('active-loans-container');
    const elClosedLoans = document.getElementById('closed-loans-container');
    const elTxTableBody = document.getElementById('transactions-table-body');
    
    const elProfileName = document.getElementById('profile-name');
    const elProfileEmail = document.getElementById('profile-email');
    const elProfilePhone = document.getElementById('profile-phone');
    const elProfileDob = document.getElementById('profile-dob');
    const elProfileIdentity = document.getElementById('profile-identity');
    const elProfileOccupation = document.getElementById('profile-occupation');
    const elProfileIncome = document.getElementById('profile-income');
    const elSidebarUserName = document.getElementById('sidebar-user-name');
    const elSaveProfileBtn = document.getElementById('saveProfileBtn');

    const modalAvailableLimit = document.getElementById('modal-available-limit');
    
    // --- Render Functions ---
    function renderApp() {
        renderDashboard();
        renderLoans();
        renderTransactions();
        renderSettings();
        lucide.createIcons();
        bindDynamicEventListeners();
    }

    function renderDashboard() {
        elDashOutstanding.textContent = formatCurrency(appState.balance.outstanding);
        elDashAvailable.textContent = formatCurrency(appState.balance.available);
        
        const limit = appState.balance.limit;
        const used = limit - appState.balance.available;
        const usedPercentage = Math.round((used / limit) * 100);
        elDashProgressBar.style.width = `${usedPercentage}%`;
        elDashProgressText.textContent = `${usedPercentage}% used of ${formatCurrency(limit)} limit`;

        const elTrustScore = document.getElementById('dashboard-trust-score');
        const elTrustProgress = document.getElementById('dashboard-trust-progress');
        const elTrustText = document.getElementById('dashboard-trust-text');
        if (elTrustScore) {
            const score = appState.user.trustScore || 85;
            elTrustScore.textContent = score;
            elTrustProgress.style.width = `${score}%`;
            
            if (score >= 80) {
                elTrustProgress.style.backgroundColor = 'var(--success)';
                elTrustText.textContent = 'Excellent';
            } else if (score >= 50) {
                elTrustProgress.style.backgroundColor = '#f59e0b';
                elTrustText.textContent = 'Good';
            } else {
                elTrustProgress.style.backgroundColor = 'var(--danger)';
                elTrustText.textContent = 'Needs Improvement';
            }
        }

        const activeLoans = appState.loans.filter(l => l.status === 'active');
        if (activeLoans.length > 0) {
            activeLoans.sort((a, b) => new Date(a.nextPayment) - new Date(b.nextPayment));
            elDashNextDue.textContent = `Due on ${formatDate(activeLoans[0].nextPayment)}`;
        } else {
            elDashNextDue.textContent = 'No payments due';
        }

        const recentTxs = [...appState.transactions].slice(0, 3);
        if (recentTxs.length === 0) {
            elDashTxList.innerHTML = '<p class="text-muted p-4">No recent activity.</p>';
        } else {
            elDashTxList.innerHTML = recentTxs.map(tx => generateTxHTML(tx)).join('');
        }

        modalAvailableLimit.textContent = formatCurrency(appState.balance.available);
    }

    function renderLoans() {
        const activeLoans = appState.loans.filter(l => l.status === 'active');
        const closedLoans = appState.loans.filter(l => l.status === 'closed');

        if (activeLoans.length === 0) {
            elActiveLoans.innerHTML = '<p class="text-muted">No active loans.</p>';
        } else {
            elActiveLoans.innerHTML = activeLoans.map(loan => `
                <div class="loan-detail-card glass-light">
                    <div class="loan-header">
                        <div>
                            <h3>${loan.type}</h3>
                            <span class="text-small text-muted">ID: ${loan.id}</span>
                        </div>
                        <div class="status-badge active">Active</div>
                    </div>
                    <div class="loan-body">
                        <div class="loan-stat">
                            <span class="text-muted">Principal</span>
                            <span>${formatCurrency(loan.principal)}</span>
                        </div>
                        <div class="loan-stat">
                            <span class="text-muted">Interest</span>
                            <span>${formatCurrency(loan.interest)}</span>
                        </div>
                        <div class="loan-stat">
                            <span class="text-muted">Remaining</span>
                            <span class="text-accent text-bold">${formatCurrency(loan.total)}</span>
                        </div>
                    </div>
                    <div class="loan-footer">
                        <div class="next-payment">
                            <i data-lucide="calendar"></i> Next payment: ${formatDate(loan.nextPayment)}
                        </div>
                        <button class="secondary-btn text-small btn-view-details" data-loan-id="${loan.id}">View Details</button>
                    </div>
                </div>
            `).join('');
        }

        if (closedLoans.length === 0) {
            elClosedLoans.innerHTML = '<p class="text-muted">No closed loans.</p>';
        } else {
            elClosedLoans.innerHTML = closedLoans.map(loan => `
                <div class="loan-detail-card glass-light">
                    <div class="loan-header">
                        <div>
                            <h3>${loan.type}</h3>
                            <span class="text-small text-muted">ID: ${loan.id}</span>
                        </div>
                        <div class="status-badge closed">Paid in Full</div>
                    </div>
                    <div class="loan-body">
                        <div class="loan-stat">
                            <span class="text-muted">Amount</span>
                            <span>${formatCurrency(loan.principal)}</span>
                        </div>
                        <div class="loan-stat">
                            <span class="text-muted">Closed On</span>
                            <span>${formatDate(loan.endDate)}</span>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    }

    let currentTxFilter = 'all'; 
    
    function renderTransactions() {
        let filteredTxs = [...appState.transactions];
        if (currentTxFilter !== 'all') {
            filteredTxs = filteredTxs.filter(tx => tx.type === currentTxFilter);
        }
        
        if (filteredTxs.length === 0) {
            elTxTableBody.innerHTML = '<tr><td colspan="5" class="text-muted text-center py-4">No transactions found.</td></tr>';
        } else {
            elTxTableBody.innerHTML = filteredTxs.map(tx => `
                <tr>
                    <td>${formatDate(tx.date)}</td>
                    <td><span class="tx-badge ${tx.type}">${tx.title}</span></td>
                    <td class="text-muted">${tx.id}</td>
                    <td class="${tx.type === 'receive' ? 'positive' : ''}">${tx.type === 'receive' ? '+' : '-'}${formatCurrency(tx.amount)}</td>
                    <td><span class="status-dot success"></span> Completed</td>
                </tr>
            `).join('');
        }
    }

    function renderSettings() {
        elProfileName.value = appState.user.name || "";
        elProfileEmail.value = appState.user.email || "";
        elProfilePhone.value = appState.user.phone || currentUser.phoneNumber || "";
        elProfileDob.value = appState.user.dob || "";
        elProfileIdentity.value = appState.user.identity || "";
        elProfileOccupation.value = appState.user.occupation || "";
        elProfileIncome.value = appState.user.income || "";
        
        if (appState.user.bank) {
            document.getElementById('bank-account').value = appState.user.bank.account || "";
            document.getElementById('bank-ifsc').value = appState.user.bank.ifsc || "";
            document.getElementById('bank-upi').value = appState.user.bank.upi || "";
        }
        
        elSidebarUserName.textContent = appState.user.name || "User";
    }

    function generateTxHTML(tx) {
        const icon = tx.type === 'receive' ? 'arrow-down-left' : 'arrow-up-right';
        const sign = tx.type === 'receive' ? '+' : '-';
        const colorClass = tx.type === 'receive' ? 'positive' : '';
        return `
            <div class="transaction-item">
                <div class="tx-icon ${tx.type}"><i data-lucide="${icon}"></i></div>
                <div class="tx-details">
                    <div class="tx-title">${tx.title}</div>
                    <div class="tx-date">${formatDate(tx.date)}</div>
                </div>
                <div class="tx-amount ${colorClass}">${sign}${formatCurrency(tx.amount)}</div>
            </div>
        `;
    }

    // --- Logic & Event Listeners ---

    // Save Profile
    elSaveProfileBtn.addEventListener('click', async () => {
        elSaveProfileBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Saving...';
        lucide.createIcons();
        elSaveProfileBtn.disabled = true;

        const updatedData = {
            name: elProfileName.value,
            email: elProfileEmail.value,
            phone: elProfilePhone.value,
            dob: elProfileDob.value,
            identity: elProfileIdentity.value,
            occupation: elProfileOccupation.value,
            income: elProfileIncome.value,
            bank: {
                account: document.getElementById('bank-account').value,
                ifsc: document.getElementById('bank-ifsc').value,
                upi: document.getElementById('bank-upi').value
            }
        };

        try {
            await updateDoc(doc(db, 'users', currentUser.uid), updatedData);
            Object.assign(appState.user, updatedData);
            renderSettings();
            alert('Profile saved successfully!');
        } catch (error) {
            console.error("Error updating profile", error);
            alert("Failed to save profile.");
        } finally {
            elSaveProfileBtn.innerHTML = 'Save Changes';
            elSaveProfileBtn.disabled = false;
        }
    });

    // -- Navigation / SPA Logic --
    const navItems = document.querySelectorAll('.nav-item, .nav-shortcut');
    const viewSections = document.querySelectorAll('.view-section');
    const pageTitle = document.getElementById('page-title');

    const titles = {
        'dashboard-view': 'Overview',
        'loans-view': 'My Loans',
        'transactions-view': 'Transaction History',
        'settings-view': 'Settings'
    };

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            if(item.id === 'logoutBtn') return; // Handled separately
            if(item.tagName === 'A') e.preventDefault();
            
            const targetId = item.getAttribute('data-target');
            if (!targetId) return;

            if (item.classList.contains('nav-item')) {
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');
            } else {
                document.querySelectorAll('.nav-item').forEach(nav => {
                    if(nav.getAttribute('data-target') === targetId) nav.classList.add('active');
                    else nav.classList.remove('active');
                });
            }

            viewSections.forEach(section => {
                section.classList.remove('active');
                section.classList.add('hidden');
            });
            const activeSection = document.getElementById(targetId);
            activeSection.classList.remove('hidden');
            activeSection.classList.add('active');
            pageTitle.textContent = titles[targetId];
        });
    });

    // -- Transaction Filters Logic --
    const filterBtns = document.querySelectorAll('#transactions-view .filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const filterText = btn.textContent.toLowerCase();
            if (filterText === 'all') currentTxFilter = 'all';
            else if (filterText === 'loans') currentTxFilter = 'receive';
            else if (filterText === 'repayments') currentTxFilter = 'pay';
            
            renderTransactions();
        });
    });

    // -- Logout Logic --
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await signOut(auth);
            window.location.href = 'auth.html';
        });
    }

    // -- Mobile Sidebar Logic --
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    if (mobileMenuBtn && sidebar && sidebarOverlay) {
        const toggleSidebar = () => {
            sidebar.classList.toggle('sidebar-open');
            sidebarOverlay.classList.toggle('active');
        };

        mobileMenuBtn.addEventListener('click', toggleSidebar);
        sidebarOverlay.addEventListener('click', toggleSidebar);
        
        // Close sidebar on nav item click (mobile)
        const allNavItems = document.querySelectorAll('.nav-item');
        allNavItems.forEach(item => {
            item.addEventListener('click', () => {
                if (window.innerWidth <= 768) {
                    sidebar.classList.remove('sidebar-open');
                    sidebarOverlay.classList.remove('active');
                }
            });
        });
    }

    // -- Loan Request Modal Logic --
    const modalOverlay = document.getElementById('loanModal');
    const requestBtn = document.getElementById('requestLoanBtn');
    const closeBtn = document.getElementById('closeModalBtn');
    const cancelBtn = document.getElementById('cancelModalBtn');
    const confirmBtn = document.getElementById('confirmLoanBtn');

    const presetBtns = document.querySelectorAll('.preset-btn');
    const customInput = document.getElementById('customAmount');
    
    const elModalFee = document.getElementById('modal-fee');
    const elModalTotal = document.getElementById('modal-total');

    requestBtn.addEventListener('click', () => {
        customInput.max = appState.balance.available;
        modalOverlay.classList.add('active');
        updateCalculations(customInput.value);
    });

    const closeLoanModal = () => modalOverlay.classList.remove('active');
    closeBtn.addEventListener('click', closeLoanModal);
    cancelBtn.addEventListener('click', closeLoanModal);

    presetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            presetBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const amount = parseInt(btn.textContent.replace('Rs.', ''));
            customInput.value = amount;
            updateCalculations(amount);
        });
    });

    customInput.addEventListener('input', (e) => {
        presetBtns.forEach(b => b.classList.remove('active'));
        let value = parseFloat(e.target.value) || 0;
        if (value > appState.balance.available) {
            value = appState.balance.available;
            e.target.value = value;
        }
        updateCalculations(value);
    });

    function updateCalculations(amount) {
        const feeRate = 0.05; 
        const fee = amount * feeRate;
        const total = parseFloat(amount) + fee;
        elModalFee.textContent = fee.toFixed(2);
        elModalTotal.textContent = total.toFixed(2);
    }

    confirmBtn.addEventListener('click', async () => {
        const principal = parseFloat(customInput.value) || 0;
        if (principal <= 0 || principal > appState.balance.available) {
            alert("Invalid amount or exceeds available limit.");
            return;
        }

        confirmBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Processing...';
        lucide.createIcons();
        confirmBtn.disabled = true;
        
        try {
            const fee = principal * 0.05;
            const total = principal + fee;
            const emiCount = principal > 200 ? 3 : 1;
            const emiAmount = total / emiCount;
            const now = new Date();

            // 1. Add Loan to Firestore
            const loanData = {
                user_id: currentUser.uid,
                type: principal > 200 ? 'Personal Loan' : 'Micro Loan',
                principal: principal,
                interest: fee,
                total: total,
                emiCount: emiCount,
                emiAmount: emiAmount,
                status: 'active',
                startDate: now.toISOString(),
                endDate: new Date(now.getTime() + emiCount * 30 * 24 * 60 * 60 * 1000).toISOString(),
                nextPayment: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
            };
            const loanRef = await addDoc(collection(db, 'loans'), loanData);
            appState.loans.unshift({ id: loanRef.id, ...loanData });

            // 2. Add Transaction to Firestore
            const txData = {
                user_id: currentUser.uid,
                date: now.toISOString(),
                type: 'receive',
                title: 'Loan Received',
                amount: principal
            };
            const txRef = await addDoc(collection(db, 'transactions'), txData);
            appState.transactions.unshift({ id: txRef.id, ...txData });

            // 3. Update Balance in Firestore
            appState.balance.available -= principal;
            appState.balance.outstanding += total;
            await updateDoc(doc(db, 'balances', currentUser.uid), {
                available: appState.balance.available,
                outstanding: appState.balance.outstanding
            });

            renderApp();
            closeLoanModal();
            alert('Loan request approved and transferred!');
        } catch (error) {
            console.error("Loan Request Failed", error);
            alert("Failed to process loan request.");
        } finally {
            confirmBtn.innerHTML = 'Confirm Request';
            confirmBtn.disabled = false;
        }
    });

    // -- EMI Details Modal & Pay Now Logic --
    const detailsModal = document.getElementById('loanDetailsModal');
    const closeDetailsBtn = document.getElementById('closeDetailsModalBtn');
    const doneDetailsBtn = document.getElementById('doneDetailsModalBtn');
    const payNowBtn = document.getElementById('payNowBtn');
    
    let currentActiveLoanId = null;

    const closeDetailsModal = () => {
        detailsModal.classList.remove('active');
        currentActiveLoanId = null;
    };
    
    closeDetailsBtn.addEventListener('click', closeDetailsModal);
    doneDetailsBtn.addEventListener('click', closeDetailsModal);

    // Handle Pay Full Amount
    payNowBtn.addEventListener('click', async () => {
        if(!currentActiveLoanId) return;

        const loan = appState.loans.find(l => l.id === currentActiveLoanId);
        if(!loan || loan.status !== 'active') return;

        payNowBtn.innerHTML = '<i data-lucide="loader-2" class="spin"></i> Processing...';
        lucide.createIcons();
        payNowBtn.disabled = true;

        try {
            // 1. Add Repayment Transaction
            const txData = {
                user_id: currentUser.uid,
                date: new Date().toISOString(),
                type: 'pay',
                title: 'Loan Repayment',
                amount: loan.total
            };
            const txRef = await addDoc(collection(db, 'transactions'), txData);
            appState.transactions.unshift({ id: txRef.id, ...txData });

            // 2. Update Balance
            appState.balance.available += loan.principal;
            appState.balance.outstanding -= loan.total;
            if(appState.balance.outstanding < 0) appState.balance.outstanding = 0;
            if(appState.balance.available > appState.balance.limit) appState.balance.available = appState.balance.limit;

            await updateDoc(doc(db, 'balances', currentUser.uid), {
                available: appState.balance.available,
                outstanding: appState.balance.outstanding
            });

            // 3. Mark loan as closed
            loan.status = 'closed';
            loan.endDate = new Date().toISOString();
            loan.nextPayment = null;
            
            await updateDoc(doc(db, 'loans', loan.id), {
                status: 'closed',
                endDate: loan.endDate,
                nextPayment: null
            });

            renderApp();
            closeDetailsModal();
            alert('Loan fully repaid successfully! Your credit limit has been restored.');
        } catch (error) {
            console.error("Payment Failed", error);
            alert("Payment failed to process.");
        } finally {
            payNowBtn.innerHTML = 'Pay Full Amount';
            payNowBtn.disabled = false;
        }
    });

    function bindDynamicEventListeners() {
        const viewDetailsBtns = document.querySelectorAll('.btn-view-details');
        viewDetailsBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const loanId = e.target.getAttribute('data-loan-id');
                const loan = appState.loans.find(l => l.id === loanId);
                if (loan) {
                    currentActiveLoanId = loan.id;
                    
                    document.getElementById('detail-principal').textContent = formatCurrency(loan.principal);
                    document.getElementById('detail-interest').textContent = formatCurrency(loan.interest);
                    document.getElementById('detail-total').textContent = formatCurrency(loan.total);
                    
                    document.getElementById('detail-emi-count').textContent = `${loan.emiCount} of ${loan.emiCount}`;
                    document.getElementById('detail-emi-amount').textContent = formatCurrency(loan.emiAmount);
                    document.getElementById('detail-next-date').textContent = formatDate(loan.nextPayment);
                    document.getElementById('detail-end-date').textContent = formatDate(loan.endDate);
                    
                    detailsModal.classList.add('active');
                }
            });
        });
    }
});

