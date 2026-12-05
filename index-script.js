/* index-script.js - VERSION: Analytics Integrated */

document.addEventListener("DOMContentLoaded", () => {
    if (typeof db !== 'undefined') {
        syncDashboardWithAnalytics();
    }
});

function syncDashboardWithAnalytics() {
    // Membaca root database untuk mendapatkan semua data (ledger, invoice, analytics)
    db.ref('/').on('value', (snapshot) => {
        const data = snapshot.val() || {};
        
        // Mengambil data dari node 'ledger' atau 'transactions' yang juga dipakai di analytics
        const transactions = data.ledger ? Object.values(data.ledger) : [];
        const invoices = data.invoice ? Object.values(data.invoice) : [];

        // --- 1. RINGKASAN DATA ANALYTICS (STAT CARDS) ---
        
        // Menghitung Total Akun Unik (Chart of Accounts)
        const uniqueAccounts = [...new Set(transactions.map(t => t.account))];
        document.getElementById('accounts_count').textContent = uniqueAccounts.length;

        // Menghitung Total Record Transaksi
        document.getElementById('ledger').textContent = transactions.length;

        // Logika: Pendapatan (Debit) - Pengeluaran (Kredit)
        const totalDebit = transactions.reduce((sum, t) => sum + (Number(t.debit) || 0), 0);
        const totalCredit = transactions.reduce((sum, t) => sum + (Number(t.credit) || 0), 0);
        const netProfit = totalDebit - totalCredit;

        const journalCountEl = document.getElementById('journal_count');
        const journalStatusEl = document.getElementById('journal_today');
        
        journalCountEl.textContent = "Rp " + netProfit.toLocaleString('id-ID');
        journalStatusEl.textContent = netProfit >= 0 ? "Profit" : "Loss";
        journalStatusEl.className = netProfit >= 0 ? "stat-change positive" : "stat-change negative";

        // --- 2. INTEGRASI VISUAL (BAR CHART) ---
        updateDashboardCharts(invoices);
        
        // --- 3. AUDIT LOG DARI DATA ANALYTICS ---
        updateAuditLog(data.audit);
    });
}

function updateDashboardCharts(invoiceData) {
    const chartContainer = document.getElementById("chart-invoice");
    if (!chartContainer) return;

    if (invoiceData.length > 0) {
        // Ambil 5 data terbaru untuk ditampilkan di chart dashboard
        const topData = invoiceData.slice(-5);
        chartContainer.innerHTML = topData.map(inv => {
            // Kalkulasi tinggi bar (maksimal 200px)
            const height = Math.min(200, (inv.amount / 1000000) * 2); 
            return `
                <div class="chart-bar-group">
                    <div class="chart-bar bar-magenta" style="height:${height}px" title="Rp ${inv.amount}"></div>
                    <span class="chart-label">${inv.client.substring(0, 5)}...</span>
                </div>
            `;
        }).join("");
    }
}


// --- UPDATE RECEIVABLE MONITOR (Activity List) ---
const activityList = document.getElementById("activity-list");

if (activityList && data.invoice) {
    // 1. Ambil data invoice dan ubah menjadi Array
    const invoiceEntries = Object.values(data.invoice);

    // 2. Urutkan berdasarkan yang terbaru (asumsi ada field 'date' atau 'timestamp')
    // Jika tidak ada field date, dia akan mengambil urutan terakhir masuk
    const recentInvoices = invoiceEntries.slice(-5).reverse(); 

    // 3. Render ke HTML
    activityList.innerHTML = recentInvoices.map(inv => {
        // Logika warna dot berdasarkan status (opsional)
        const dotColor = inv.status === 'Paid' ? 'dot-success' : 'dot-cyan';
        
        return `
            <div class="activity-item" style="display: flex; align-items: center; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.05);">
                <div class="activity-dot ${dotColor}" style="width: 10px; height: 10px; border-radius: 50%; margin-right: 15px; flex-shrink: 0;"></div>
                <div class="activity-content" style="flex-grow: 1; display: flex; justify-content: space-between; align-items: center;">
                    <div class="activity-info">
                        <p class="activity-text" style="margin: 0; font-size: 0.9rem; color: #fff;">
                            <strong>${inv.client || 'Unknown Client'}</strong>
                        </p>
                        <span class="activity-time" style="font-size: 0.75rem; color: #aaa;">
                            Due: ${inv.due || inv.date || '-'}
                        </span>
                    </div>
                    <div class="activity-status" style="font-family: 'Space Mono', monospace; font-size: 0.85rem; color: var(--cyan-light);">
                        Rp ${Number(inv.amount || 0).toLocaleString('id-ID')}
                    </div>
                </div>
            </div>
        `;
    }).join("");
} else {
    activityList.innerHTML = "<p style='color: #888; text-align: center; padding: 20px;'>Tidak ada penagihan aktif.</p>";
}

function updateAuditLog(auditData) {
    const logList = document.getElementById("fitur-tambahan-list");
    if (!logList || !auditData) return;

    const logs = Object.values(auditData).slice(-4).reverse();
    logList.innerHTML = logs.map(log => `
        <li style="margin-bottom: 10px; font-size: 0.85rem; color: #ccc; list-style: none;">
            <span style="color: var(--cyan-light)">[${log.time.split(',')[1]}]</span> 
            ${log.action}: ${log.user}
        </li>
    `).join("");
}