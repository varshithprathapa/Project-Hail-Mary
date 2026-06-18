import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Firebase config is safe to expose client-side — it's an identifier, not a secret.
// Real access control happens in Firestore security rules, not by hiding this.
const firebaseConfig = {
  apiKey: "AIzaSyBKGfKbzMrrL74EkKLFIdLIjUZj7s5BH8s",
  authDomain: "email-reply-generator-a544d.firebaseapp.com",
  projectId: "email-reply-generator-a544d",
  storageBucket: "email-reply-generator-a544d.firebasestorage.app",
  messagingSenderId: "851871402472",
  appId: "1:851871402472:web:0f56329dae0baf2cc4bc5d"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const historyCollection = collection(db, "history");

const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const emailInput = document.getElementById("emailInput");
const toneSelect = document.getElementById("toneSelect");
const lengthToggle = document.getElementById("lengthToggle");
const generateBtn = document.getElementById("generateBtn");
const loadingState = document.getElementById("loadingState");
const errorBox = document.getElementById("errorBox");
const resultPanel = document.getElementById("resultPanel");
const resultBox = document.getElementById("resultBox");
const copyBtn = document.getElementById("copyBtn");
const historyList = document.getElementById("historyList");
const searchInput = document.getElementById("searchInput");
const filterTone = document.getElementById("filterTone");
const exportBtn = document.getElementById("exportBtn");

let selectedLength = "Medium";
let allHistory = [];

lengthToggle.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  [...lengthToggle.children].forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  selectedLength = btn.dataset.len;
});

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.classList.add("visible");
}

function clearError() {
  errorBox.classList.remove("visible");
  errorBox.textContent = "";
}

function setStatus(ok, text) {
  statusDot.classList.toggle("ready", ok);
  statusText.textContent = text;
}

// Calls OUR OWN serverless function instead of Groq directly.
// The Groq API key never reaches the browser — it stays on the server.
async function generateReply() {
  const email = emailInput.value.trim();
  const tone = toneSelect.value;

  if (!email) {
    showError("Paste an email before generating a reply.");
    return;
  }

  clearError();
  resultPanel.classList.remove("visible");
  generateBtn.disabled = true;
  loadingState.classList.add("visible");

  try {
    const res = await fetch("/.netlify/functions/generate-reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        tone,
        length: selectedLength
      })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.error || "Something went wrong generating the reply.");
    }

    const replyText = data.reply;

    resultBox.textContent = replyText;
    resultPanel.classList.add("visible");

    await addDoc(historyCollection, {
      originalEmail: email,
      tone: tone,
      length: selectedLength,
      reply: replyText,
      createdAt: serverTimestamp()
    });

    await loadHistory();

  } catch (err) {
    console.error(err);
    showError("Couldn't generate a reply: " + err.message);
  } finally {
    generateBtn.disabled = false;
    loadingState.classList.remove("visible");
  }
}

generateBtn.addEventListener("click", generateReply);

copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultBox.textContent);
    copyBtn.textContent = "Copied";
    copyBtn.classList.add("copied");
    setTimeout(() => {
      copyBtn.textContent = "Copy";
      copyBtn.classList.remove("copied");
    }, 1800);
  } catch {
    showError("Couldn't copy to clipboard. Select the text manually.");
  }
});

async function loadHistory() {
  try {
    const q = query(historyCollection, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    allHistory = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderHistory();
    setStatus(true, "Connected");
  } catch (err) {
    console.error(err);
    setStatus(false, "Offline");
  }
}

function renderHistory() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const toneFilter = filterTone.value;

  let filtered = allHistory.filter((item) => {
    const matchesSearch =
      !searchTerm ||
      item.originalEmail?.toLowerCase().includes(searchTerm) ||
      item.reply?.toLowerCase().includes(searchTerm);
    const matchesTone = !toneFilter || item.tone === toneFilter;
    return matchesSearch && matchesTone;
  });

  if (filtered.length === 0) {
    historyList.innerHTML = `<div class="empty-state">No matching history yet.</div>`;
    return;
  }

  historyList.innerHTML = filtered
    .map((item) => {
      const date = item.createdAt?.toDate
        ? item.createdAt.toDate().toLocaleString()
        : "Just now";
      const originalShort = (item.originalEmail || "").slice(0, 140);
      return `
        <div class="history-item">
          <div class="meta">
            <span><span class="tone-badge">${escapeHtml(item.tone || "")}</span> &nbsp; ${escapeHtml(item.length || "")}</span>
            <span>${escapeHtml(date)}</span>
          </div>
          <div class="original">Original: ${escapeHtml(originalShort)}${item.originalEmail?.length > 140 ? "..." : ""}</div>
          <div class="reply-preview">${escapeHtml(item.reply || "")}</div>
        </div>
      `;
    })
    .join("");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

searchInput.addEventListener("input", renderHistory);
filterTone.addEventListener("change", renderHistory);

exportBtn.addEventListener("click", () => {
  if (allHistory.length === 0) {
    showError("No history to export yet.");
    return;
  }
  const headers = ["Date", "Tone", "Length", "Original Email", "Generated Reply"];
  const rows = allHistory.map((item) => {
    const date = item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : "";
    return [date, item.tone, item.length, item.originalEmail, item.reply]
      .map((v) => `"${(v || "").toString().replace(/"/g, '""')}"`)
      .join(",");
  });
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "email-reply-history.csv";
  a.click();
  URL.revokeObjectURL(url);
});

loadHistory();
