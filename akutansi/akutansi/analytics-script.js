/* FULL CODE: index-script.js 
   Struktur: ID | User | Data (Horizontal)
*/

// Inisialisasi saat halaman dimuat
document.addEventListener("DOMContentLoaded", () => {
    if (typeof db !== 'undefined') {
        loadAllData();
    }
});

// 1. LOAD DATA & HITUNG STATISTIK (READ)
function loadAllData() {
    db.ref('/').on('value', (snapshot) => {
        const data = snapshot.val() || {};
        
        // Update Tabel-Tabel
        renderLedger(data.ledger || {});
        renderInvoices(data.invoice || {});
        renderAudit(data.audit || {});

        // --- LOGIKA HITUNG ANGKA DASHBOARD ---
        const ledgerEntries = data.ledger ? Object.values(data.ledger) : [];
        const invoiceEntries = data.invoice ? Object.values(data.invoice) : [];

        // A. Chart of Accounts (Jumlah Akun Unik)
        const uniqueAccounts = [...new Set(ledgerEntries.map(item => item.account))];
        document.getElementById('accounts_count').textContent = uniqueAccounts.length;

        // B. General Ledger (Total Nominal Debit)
        const totalDebit = ledgerEntries.reduce((sum, item) => sum + (Number(item.debit) || 0), 0);
        document.getElementById('ledger_count').textContent = "Rp " + totalDebit.toLocaleString('id-ID');

        // C. Journal Entry (Total Nominal Tagihan/Invoice)
        const totalInv = invoiceEntries.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
        document.getElementById('journal_count').textContent = "Rp " + totalInv.toLocaleString('id-ID');

        // D. Reconciliation (Status Balance)
        const totalCredit = ledgerEntries.reduce((sum, item) => sum + (Number(item.credit) || 0), 0);
        const selisih = totalDebit - totalCredit;
        document.getElementById('reconciliation_percent').textContent = selisih === 0 ? "100%" : "ERR";
        document.getElementById('reconciliation_change').textContent = selisih === 0 ? "Balanced" : "Selisih: Rp " + Math.abs(selisih).toLocaleString('id-ID');
        
        // --- UPDATE BAR CHART INVOICE ---
        updateInvoiceChart(invoiceEntries);
    });
}

// 2. SIMPAN DATA DENGAN USER & ID (CREATE & UPDATE)
async function saveData(type) {
    const currentUser = "Admin_Temp"; // Anda bisa mengganti ini dengan sistem login nanti
    
    if (type === "ledger") {
        const id = document.getElementById("j-id").value;
        const newRef = db.ref('ledger').push(); // Generate ID unik jika baru
        const targetId = id || newRef.key;

        const payload = {
            id: targetId,
            user: currentUser,
            date: document.getElementById("j-date").value,
            description: document.getElementById("j-desc").value,
            account: document.getElementById("j-account").value,
            debit: Number(document.getElementById("j-debit").value || 0),
            credit: Number(document.getElementById("j-credit").value || 0),
            timestamp: new Date().toISOString()
        };

        await db.ref(`ledger/${targetId}`).set(payload);
    }

    if (type === "invoice") {
        const id = document.getElementById("inv-id").value;
        const newRef = db.ref('invoice').push();
        const targetId = id || newRef.key;

        const payload = {
            id: targetId,
            user: currentUser,
            client: document.getElementById("inv-client").value,
            type: document.getElementById("inv-type").value,
            amount: Number(document.getElementById("inv-amount").value || 0),
            due: document.getElementById("inv-due").value,
            timestamp: new Date().toISOString()
        };

        await db.ref(`invoice/${targetId}`).set(payload);
    }

    // Catat ke Audit Log
    db.ref('audit').push({
        time: new Date().toLocaleString(),
        user: currentUser,
        action: "SIMPAN_" + type.toUpperCase(),
        desc: `Menyimpan data ${type} ke tabel.`
    });

    resetForm();
    alert("Data Berhasil Disimpan Secara Horizontal!");
}

// 3. HAPUS DATA
async function deleteItem(type, id) {
    if (!confirm("Hapus baris ini dari database?")) return;
    await db.ref(`${type}/${id}`).remove();
}

// 4. RENDER TABEL (TETAP SESUAI LAYOUT ASLI ANDA)
function renderLedger(ledger) {
    const tbody = document.getElementById("table-ledger");
    if(!tbody) return;
    tbody.innerHTML = "";
    Object.values(ledger).forEach((row) => {
        tbody.innerHTML += `
        <tr>
            <td>${row.date}</td>
            <td>${row.account}</td>
            <td>${row.description}</td>
            <td>${row.debit.toLocaleString('id-ID')}</td>
            <td>${row.credit.toLocaleString('id-ID')}</td>
            <td class="action-cell">
                <button class="btn-edit" onclick='prepEditLedger("${row.id}", ${JSON.stringify(row)})'>Edit</button>
                <button class="btn-delete" onclick='deleteItem("ledger","${row.id}")'>Hapus</button>
            </td>
        </tr>`;
    });
}

function renderInvoices(rows) {
    const tbody = document.getElementById("table-invoices");
    if(!tbody) return;
    tbody.innerHTML = "";
    Object.values(rows).forEach((row) => {
        tbody.innerHTML += `
        <tr>
            <td>${row.client}</td>
            <td>${row.type}</td>
            <td>Rp ${row.amount.toLocaleString('id-ID')}</td>
            <td>${row.due}</td>
            <td class="action-cell">
                <button class="btn-edit" onclick='prepEditInvoice("${row.id}", ${JSON.stringify(row)})'>Edit</button>
                <button class="btn-delete" onclick='deleteItem("invoice","${row.id}")'>Hapus</button>
            </td>
        </tr>`;
    });
}

function renderAudit(rows) {
    const tbody = document.getElementById("table-audit");
    if(!tbody) return;
    tbody.innerHTML = "";
    Object.values(rows).reverse().forEach((row) => {
        tbody.innerHTML += `<tr><td>${row.time}</td><td>${row.user}</td><td>${row.action}</td><td>${row.desc}</td></tr>`;
    });
}

// 5. HELPER FUNGSI
function updateInvoiceChart(invoiceData) {
    const chartContainer = document.getElementById("chart-invoice");
    if (!chartContainer) return;
    chartContainer.innerHTML = invoiceData.map(inv => {
        const barHeight = Math.min(200, (inv.amount / 1000000) * 2); 
        return `
            <div class="chart-bar-group">
                <div class="chart-bar bar-emerald" style="height:${barHeight}px"></div>
                <span class="chart-label">${inv.client}</span>
            </div>`;
    }).join("");
}

function prepEditLedger(id, row) {
    document.getElementById("j-id").value = id;
    document.getElementById("j-date").value = row.date;
    document.getElementById("j-desc").value = row.description;
    document.getElementById("j-account").value = row.account;
    document.getElementById("j-debit").value = row.debit;
    document.getElementById("j-credit").value = row.credit;
    window.scrollTo(0, 0);
}

function prepEditInvoice(id, row) {
    document.getElementById("inv-id").value = id;
    document.getElementById("inv-client").value = row.client;
    document.getElementById("inv-type").value = row.type;
    document.getElementById("inv-amount").value = row.amount;
    document.getElementById("inv-due").value = row.due;
    window.scrollTo(0, 0);
}

function resetForm() {
    document.querySelectorAll("input").forEach(i => i.value = "");
}

function openTab(evt, id) {
    document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(tab => tab.classList.remove("active"));
    evt.target.classList.add("active");
    document.getElementById(id).classList.add("active");
}