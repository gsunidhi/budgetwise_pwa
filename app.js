const STORAGE_KEY = "budgetwise_transactions_v1";
let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let activeFilter = "all";
let deferredPrompt = null;

const totalIncomeEl = document.getElementById("totalIncome");
const totalOutflowEl = document.getElementById("totalOutflow");
const netRetainedEl = document.getElementById("netRetained");
const txListEl = document.getElementById("txList");
const quickAddForm = document.getElementById("quickAddForm");
const csvInput = document.getElementById("csvInput");
const importStatus = document.getElementById("importStatus");
const clearBtn = document.getElementById("clearBtn");
const installBtn = document.getElementById("installBtn");

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  render();
}

function formatINR(num) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num || 0);
}

function render() {
  const income = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const outflow = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  totalIncomeEl.textContent = formatINR(income);
  totalOutflowEl.textContent = formatINR(outflow);
  netRetainedEl.textContent = formatINR(income - outflow);

  const visible =
    activeFilter === "all"
      ? transactions
      : transactions.filter((t) => t.type === activeFilter);

  txListEl.innerHTML = visible.length
    ? visible
        .map(
          (t) => `
        <li class="tx-item">
          <div>
            <div><strong>${escapeHtml(t.description)}</strong></div>
            <div class="tx-meta">${escapeHtml(t.category)} • ${t.date}</div>
          </div>
          <strong>${t.type === "income" ? "+" : "-"}${formatINR(t.amount)}</strong>
        </li>
      `
        )
        .join("")
    : `<li class="tx-item"><span class="tx-meta">No transactions yet.</span></li>`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m]));
}

quickAddForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const description = document.getElementById("descInput").value.trim();
  const amount = Math.abs(parseFloat(document.getElementById("amountInput").value));
  const type = document.getElementById("typeInput").value;
  const category = document.getElementById("categoryInput").value.trim() || "General";

  if (!description || Number.isNaN(amount) || amount <= 0) return;

  transactions.unshift({
    id: crypto.randomUUID(),
    date: new Date().toISOString().slice(0, 10),
    description,
    amount,
    type,
    category,
  });

  quickAddForm.reset();
  document.getElementById("categoryInput").value = "General";
  saveAndRender();
});

csvInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const text = await file.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) {
    importStatus.textContent = "CSV looks empty.";
    return;
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const descIdx = headers.findIndex((h) => h.includes("desc") || h.includes("narr"));
  const debitIdx = headers.findIndex((h) => h.includes("debit") || h.includes("withdraw"));
  const creditIdx = headers.findIndex((h) => h.includes("credit") || h.includes("deposit"));
  const dateIdx = headers.findIndex((h) => h.includes("date"));

  let added = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const description = cols[descIdx >= 0 ? descIdx : 1] || "Statement Entry";
    const debit = parseFloat((cols[debitIdx] || "0").replace(/[^0-9.-]/g, "")) || 0;
    const credit = parseFloat((cols[creditIdx] || "0").replace(/[^0-9.-]/g, "")) || 0;
    const date = cols[dateIdx] || new Date().toISOString().slice(0, 10);

    if (credit > 0) {
      transactions.unshift({ id: crypto.randomUUID(), date, description, amount: Math.abs(credit), type: "income", category: "Imported" });
      added++;
    } else if (debit > 0) {
      transactions.unshift({ id: crypto.randomUUID(), date, description, amount: Math.abs(debit), type: "expense", category: "Imported" });
      added++;
    }
  }

  importStatus.textContent = `Imported ${added} rows from ${file.name}.`;
  saveAndRender();
});

clearBtn.addEventListener("click", () => {
  transactions = [];
  saveAndRender();
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.view;
    render();
  });
});

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove("hidden");
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add("hidden");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}

render();