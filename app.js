import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, where, updateDoc, doc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDzdZEp-j2jk_beqXRDsRheNGLqlG1Egd0",
  authDomain: "shortcode-app.firebaseapp.com",
  projectId: "shortcode-app",
  storageBucket: "shortcode-app.firebasestorage.app",
  messagingSenderId: "320579668886",
  appId: "1:320579668886:web:7bedd81b88ac59f59bebb7",
  measurementId: "G-D7MSCP7Q11"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const params = new URLSearchParams(window.location.search);
const key = params.get("key") || "default";

let currentEditId = null;

function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = message;

  if (isError) {
    toast.classList.add('error');
  } else {
    toast.classList.remove('error');
  }

  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

function updateKeyBadge() {
  const badge = document.getElementById('keyDisplay');
  if (params.get("key")) {
    badge.textContent = `Room: ${key}`;
    badge.style.display = 'inline-block';
  }
}

// Setup Tab Navigation
function setupTabs() {
  const tabCreate = document.getElementById('tabCreate');
  const tabView = document.getElementById('tabView');
  const createView = document.getElementById('createView');
  const listView = document.getElementById('listView');

  tabCreate.addEventListener('click', () => {
    tabCreate.classList.add('active');
    tabView.classList.remove('active');
    createView.classList.add('active');
    listView.classList.remove('active');
  });

  tabView.addEventListener('click', () => {
    tabView.classList.add('active');
    tabCreate.classList.remove('active');
    listView.classList.add('active');
    createView.classList.remove('active');
    loadData(); // Load data dynamically when tab is clicked
  });
}

document.addEventListener('DOMContentLoaded', () => {
  updateKeyBadge();
  setupTabs();
  const saveBtn = document.getElementById('saveBtn');
  saveBtn.addEventListener('click', saveData);
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  cancelEditBtn.addEventListener('click', cancelEdit);

  document.getElementById('closeModalBtn').addEventListener('click', () => {
    document.getElementById('docModal').classList.remove('active');
  });

  document.getElementById('docModal').addEventListener('click', (e) => {
    if (e.target.id === 'docModal') {
      document.getElementById('docModal').classList.remove('active');
    }
  });
});

function cancelEdit() {
  currentEditId = null;
  document.getElementById('title').value = '';
  document.getElementById('content').value = '';
  document.getElementById('saveBtn').textContent = 'Save Document';
  document.getElementById('cancelEditBtn').style.display = 'none';
}

window.editDocument = function (id, encodedTitle, encodedContent) {
  document.getElementById('docModal').classList.remove('active');
  document.getElementById("title").value = decodeURIComponent(encodedTitle);
  document.getElementById("content").value = decodeURIComponent(encodedContent);
  currentEditId = id;
  document.getElementById('saveBtn').textContent = 'Update Document';
  document.getElementById('cancelEditBtn').style.display = 'block';

  // Switch to Write tab
  document.getElementById('tabCreate').click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.editDocumentInline = function (id) {
  const titleEl = document.getElementById('viewTitle');
  const contentEl = document.getElementById('viewContent');
  const title = titleEl ? titleEl.innerText : '';
  const content = contentEl ? contentEl.innerText : '';

  const html = `
      <div class="document-wrapper">
        <div class="document-card">
            <input type="text" id="inlineEditTitle" class="inline-edit-input inline-title" value="${escapeHTML(title)}">
            <textarea id="inlineEditContent" class="inline-edit-input inline-content">${escapeHTML(content)}</textarea>
        </div>
        <div class="doc-actions">
           <button class="btn-icon" onclick="saveInlineEdit('${id}')" title="Save Changes" style="background: var(--success); color: white; border: none;">
             <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
             </svg>
           </button>
           <button class="btn-icon" onclick="viewDocument('${id}', '${encodeURIComponent(title).replace(/'/g, "%27")}', '${encodeURIComponent(content).replace(/'/g, "%27")}')" title="Cancel Edit">
             <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
               <line x1="18" y1="6" x2="6" y2="18"></line>
               <line x1="6" y1="6" x2="18" y2="18"></line>
             </svg>
           </button>
        </div>
      </div>
    `;
  document.getElementById('modalBody').innerHTML = html;
};

window.saveInlineEdit = async function (id) {
  const rawTitle = document.getElementById('inlineEditTitle').value.trim();
  const rawContent = document.getElementById('inlineEditContent').value.trim();

  if (!rawTitle || !rawContent) {
    showToast('Fields cannot be empty', true);
    return;
  }

  try {
    const docRef = doc(db, "shortcodes", id);
    await updateDoc(docRef, {
      title: rawTitle,
      content: rawContent,
      lastEdited: Date.now()
    });
    showToast('Updated Successfully!');

    loadData();
    viewDocument(id, encodeURIComponent(rawTitle), encodeURIComponent(rawContent));
  } catch (error) {
    console.error("Error inline editing:", error);
    showToast('Error updating document', true);
  }
};

window.deleteDocument = async function (id) {
  if (confirm("Are you sure you want to delete this document? \nThis action cannot be undone.")) {
    try {
      await deleteDoc(doc(db, "shortcodes", id));
      showToast("Document deleted successfully");
      document.getElementById('docModal').classList.remove('active');

      // If currently editing this document, cancel the edit
      if (currentEditId === id) {
        cancelEdit();
      }

      // Reload the list
      loadData();
    } catch (error) {
      console.error("Error deleting document: ", error);
      showToast("Failed to delete document", true);
    }
  }
};

// PDF Download logic
window.downloadAsPDF = function (id, encodedTitle) {
  const title = encodedTitle ? decodeURIComponent(encodedTitle) : 'document';
  const element = document.getElementById(`doc-${id}`);
  if (!element) return;

  showToast("Generating PDF...");
  const opt = {
    margin: 0.5,
    filename: `${title ? title.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'document'}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
  };

  html2pdf().set(opt).from(element).save().then(() => {
    showToast("PDF Downloaded successfully!");
  });
};

async function saveData() {
  const titleInput = document.getElementById("title");
  const contentInput = document.getElementById("content");

  const title = titleInput.value.trim();
  const content = contentInput.value.trim();

  if (!title || !content) {
    showToast("Please fill in both fields", true);
    return;
  }

  const btn = document.getElementById('saveBtn');
  const ogText = btn.textContent;
  btn.textContent = 'Saving...';
  btn.disabled = true;

  try {
    if (currentEditId) {
      const docRef = doc(db, "shortcodes", currentEditId);
      await updateDoc(docRef, {
        title,
        content,
        lastEdited: Date.now()
      });
      showToast("Updated Successfully!");
      cancelEdit(); // Reset form & ID
    } else {
      await addDoc(collection(db, "shortcodes"), {
        title,
        content,
        key,
        timestamp: Date.now()
      });
      showToast("Saved Successfully!");
      titleInput.value = '';
      contentInput.value = '';
    }

    // Auto switch to view tab
    document.getElementById('tabView').click();
  } catch (error) {
    console.error("Error adding document: ", error);
    showToast("Error saving document", true);
  } finally {
    btn.textContent = ogText;
    btn.disabled = false;
  }
}

async function loadData() {
  const listContainer = document.getElementById("list");

  try {
    const q = query(collection(db, "shortcodes"), where("key", "==", key));
    const querySnapshot = await getDocs(q);

    let items = [];
    querySnapshot.forEach((doc) => {
      items.push({ id: doc.id, ...doc.data() });
    });

    // Sort items by timestamp descending
    items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (items.length === 0) {
      listContainer.innerHTML = `<div style="text-align: center; color: var(--text-secondary); padding: 2rem;">No documents found. Go back and create some!</div>`;
      return;
    }

    window.viewDocument = function (id, encodedTitle, encodedContent) {
      const title = decodeURIComponent(encodedTitle);
      const content = decodeURIComponent(encodedContent);
      const safeTitle = escapeHTML(title);
      const safeContent = escapeHTML(content);

      const html = `
      <div class="document-wrapper">
        <div class="document-card">
            <div class="pdf-content" id="doc-${id}">
               <h1 id="viewTitle">${safeTitle}</h1>
               <p id="viewContent">${safeContent}</p>
            </div>
        </div>
        
        <div class="doc-actions">
          <button class="btn-icon delete-btn" onclick="deleteDocument('${id}')" title="Delete Document" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.2);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
          <button class="btn-icon" onclick="editDocumentInline('${id}')" title="Edit Document">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
          <button class="btn-icon copy-btn" data-clipboard="${encodedContent}" title="Copy to clipboard">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
          <button class="btn-icon" onclick="downloadAsPDF('${id}', '${encodedTitle}')" title="Download as PDF">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
        </div>
      </div>
    `;

      document.getElementById('modalBody').innerHTML = html;

      // Bind copy
      document.getElementById('modalBody').querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const textToCopy = decodeURIComponent(e.currentTarget.getAttribute('data-clipboard'));
          navigator.clipboard.writeText(textToCopy).then(() => {
            showToast("Copied to clipboard!");
          }).catch(err => {
            showToast("Failed to copy text", true);
          });
        });
      });

      document.getElementById('docModal').classList.add('active');
    };

    let html = "";
    items.forEach((d) => {
      const safeTitle = escapeHTML(d.title);
      const safeContent = escapeHTML(d.content);

      const encTitle = encodeURIComponent(d.title).replace(/'/g, "%27");
      const encContent = encodeURIComponent(d.content).replace(/'/g, "%27");

      html += `
        <div class="small-card" onclick="viewDocument('${d.id}', '${encTitle}', '${encContent}')">
            <h3>${safeTitle}</h3>
            <p>${safeContent}</p>
        </div>
      `;
    });

    listContainer.innerHTML = html;

  } catch (error) {
    console.error("Error fetching docs:", error);
    listContainer.innerHTML = `<div style="text-align: center; color: #ef4444; padding: 2rem;">Error loading your documents. Try refreshing.</div>`;
  }
}

function escapeHTML(str) {
  if (!str) return "";
  return String(str).replace(/[&<>'"]/g,
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
