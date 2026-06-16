console.log("BQ Release Notes: main.js script loaded.");

// --- STATE MANAGEMENT ---
let allNotes = [];
let filteredNotes = [];
let currentFilter = 'all';
let searchQuery = '';
let activeTweetNote = null;

// Safe localStorage parsing
let bookmarks = [];
try {
    const saved = localStorage.getItem('bq_bookmarks');
    if (saved) {
        bookmarks = JSON.parse(saved);
        if (!Array.isArray(bookmarks)) {
            bookmarks = [];
        }
    }
} catch (e) {
    console.error("Failed to parse bookmarks from localStorage. Initializing empty:", e);
    bookmarks = [];
}

// --- DOM ELEMENTS ---
const notesGrid = document.getElementById('notes-grid');
const loadingSkeleton = document.getElementById('loading-skeleton');
const emptyState = document.getElementById('empty-state');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const statusText = document.getElementById('status-text');
const statusDot = document.querySelector('.status-dot');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const filterPills = document.getElementById('filter-pills');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalNotePreview = document.getElementById('modal-note-preview');
const tweetTextarea = document.getElementById('tweet-text');
const charCounter = document.getElementById('char-counter');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const modalTweetBtn = document.getElementById('modal-tweet-btn');

// Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');
const toastIcon = document.getElementById('toast-icon');

// Theme & Export Elements
const themeToggle = document.getElementById('theme-toggle');
const moonIcon = document.getElementById('moon-icon');
const sunIcon = document.getElementById('sun-icon');
const exportCsvBtn = document.getElementById('export-csv-btn');

// --- EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
    console.log("BQ Release Notes: DOMContentLoaded event fired.");
    try {
        fetchReleaseNotes();
        updateStarredCount();
        
        // Refresh button
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
        }
        
        // Search input
        if (searchInput) {
            searchInput.addEventListener('input', handleSearch);
        }
        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', clearSearch);
        }
        
        // Filter pills
        if (filterPills) {
            filterPills.addEventListener('click', handleFilterClick);
        }
        
        // Reset filters empty state button
        if (resetFiltersBtn) {
            resetFiltersBtn.addEventListener('click', resetAllFilters);
        }
        
        // Modal events
        if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeTweetModal);
        if (modalCancelBtn) modalCancelBtn.addEventListener('click', closeTweetModal);
        if (tweetTextarea) tweetTextarea.addEventListener('input', updateCharCount);
        if (modalTweetBtn) modalTweetBtn.addEventListener('click', postTweet);
        
        // Close modal on clicking overlay
        if (tweetModal) {
            tweetModal.addEventListener('click', (e) => {
                if (e.target === tweetModal) closeTweetModal();
            });
        }
        
        // Theme switcher init
        initTheme();
        if (themeToggle) {
            themeToggle.addEventListener('change', handleThemeToggle);
        }
        
        // Export CSV button
        if (exportCsvBtn) {
            exportCsvBtn.addEventListener('click', exportToCSV);
        }
    } catch (e) {
        console.error("Error during DOMContentLoaded initialization:", e);
    }
});

// --- API FETCH ---
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    console.log("BQ Release Notes: fetchReleaseNotes started.");
    let url = '/api/release-notes';
    if (forceRefresh) {
        url += '?refresh=true';
        showToast('Refreshing release notes...', 'info');
    }
    
    try {
        console.log(`BQ Release Notes: Fetching from API: ${url}`);
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const result = await response.json();
        console.log("BQ Release Notes: API Response parsed:", result);
        
        if (result.success) {
            allNotes = result.data;
            console.log(`BQ Release Notes: Loaded ${allNotes.length} notes successfully.`);
            updateStatus(result.source, result.last_updated);
            updateStarredCount();
            applyFiltersAndRender();
            if (forceRefresh) {
                showToast('Release notes updated successfully!', 'success');
            }
        } else {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('BQ Release Notes: Error fetching release notes:', error);
        showToast(error.message || 'Error connecting to the server.', 'error');
        if (statusText) statusText.textContent = 'Failed to load updates';
        if (statusDot) statusDot.className = 'status-dot loading';
        // Display empty state if no notes are currently loaded
        if (allNotes.length === 0) {
            showEmptyState(true);
        }
    } finally {
        showLoading(false);
        console.log("BQ Release Notes: fetchReleaseNotes completed.");
    }
}

// --- LOADING & STATUS STATES ---
function showLoading(isLoading) {
    if (isLoading) {
        loadingSkeleton.style.display = 'grid';
        notesGrid.style.display = 'none';
        emptyState.style.display = 'none';
        refreshIcon.classList.add('spin');
        refreshBtn.disabled = true;
    } else {
        loadingSkeleton.style.display = 'none';
        refreshIcon.classList.remove('spin');
        refreshBtn.disabled = false;
    }
}

function updateStatus(source, lastUpdated) {
    statusDot.className = 'status-dot';
    if (source === 'live') {
        statusText.textContent = 'Live feed updated';
    } else if (source === 'cache') {
        statusText.textContent = `Cached (Updated: ${formatTime(lastUpdated)})`;
    } else {
        statusText.textContent = 'Loaded offline backup';
        statusDot.className = 'status-dot loading';
    }
}

function formatTime(dateTimeStr) {
    try {
        // Simple extraction of time from YYYY-MM-DD HH:MM:SS
        const parts = dateTimeStr.split(' ');
        if (parts.length > 1) {
            return parts[1]; // Returns HH:MM:SS
        }
        return dateTimeStr;
    } catch (e) {
        return dateTimeStr;
    }
}

// --- FILTERING & SEARCH LOGIC ---
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
    applyFiltersAndRender();
}

function clearSearch() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    applyFiltersAndRender();
    searchInput.focus();
}

function handleFilterClick(e) {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    
    // Update active class
    document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
    pill.classList.add('active');
    
    currentFilter = pill.dataset.filter;
    applyFiltersAndRender();
}

function resetAllFilters() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
    document.querySelector('.filter-pill[data-filter="all"]').classList.add('active');
    
    currentFilter = 'all';
    applyFiltersAndRender();
}

function normalizeCategory(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('change') || t.includes('deprecation') || t.includes('notice')) return 'change';
    if (t.includes('issue') || t.includes('bug')) return 'issue';
    return 'other';
}

function applyFiltersAndRender() {
    filteredNotes = allNotes.filter(note => {
        // 1. Category filter
        const category = normalizeCategory(note.type);
        let matchesCategory = false;
        if (currentFilter === 'all') {
            matchesCategory = true;
        } else if (currentFilter === 'starred') {
            matchesCategory = bookmarks.includes(note.id);
        } else {
            matchesCategory = (category === currentFilter);
        }
        
        // 2. Search filter
        const matchesSearch = !searchQuery || 
            note.date.toLowerCase().includes(searchQuery) ||
            note.type.toLowerCase().includes(searchQuery) ||
            note.text.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });
    
    renderNotesGrid();
}

// --- RENDERING LIST OF CARDS ---
function renderNotesGrid() {
    if (filteredNotes.length === 0) {
        notesGrid.style.display = 'none';
        showEmptyState(true);
        return;
    }
    
    showEmptyState(false);
    notesGrid.style.display = 'grid';
    notesGrid.innerHTML = '';
    
    filteredNotes.forEach((note, index) => {
        const category = normalizeCategory(note.type);
        const card = document.createElement('div');
        card.className = `note-card ${category}`;
        card.style.animation = `fadeInUp 0.4s ease forwards`;
        card.style.animationDelay = `${Math.min(index * 0.05, 0.8)}s`;
        card.style.opacity = '0';
        
        const isBookmarked = bookmarks.includes(note.id);
        
        card.innerHTML = `
            <div>
                <div class="card-header">
                    <span class="date-badge">
                        <i class="fa-regular fa-calendar"></i>
                        ${note.date}
                    </span>
                    <div style="display: flex; align-items: center; gap: 0.6rem;">
                        <button class="bookmark-btn" onclick="toggleBookmark('${note.id}')" title="${isBookmarked ? 'Remove from Starred' : 'Add to Starred'}">
                            <i class="${isBookmarked ? 'fa-solid' : 'fa-regular'} fa-star" style="color: ${isBookmarked ? '#eab308' : 'var(--text-muted)'};"></i>
                        </button>
                        <span class="type-badge">${note.type}</span>
                    </div>
                </div>
                <div class="card-body">
                    ${searchQuery ? highlightHTML(note.html, searchQuery) : note.html}
                </div>
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary btn-card-action" onclick="copyToClipboard('${note.id}')" title="Copy text to clipboard">
                    <i class="fa-regular fa-copy"></i>
                    <span>Copy</span>
                </button>
                <a href="${note.link}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-card-action" title="Open in original Google Cloud Docs">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    <span>Docs</span>
                </a>
                <button class="btn btn-twitter btn-card-action" onclick="openTweetModal('${note.id}')" title="Tweet this release note">
                    <i class="fa-brands fa-x-twitter"></i>
                    <span>Tweet</span>
                </button>
            </div>
        `;
        
        notesGrid.appendChild(card);
    });
}

function showEmptyState(show) {
    emptyState.style.display = show ? 'block' : 'none';
}

// --- TWEET MODAL FUNCTIONS ---
function openTweetModal(id) {
    const note = allNotes.find(n => n.id === id);
    if (!note) return;
    
    activeTweetNote = note;
    
    // Set note preview context in modal
    modalNotePreview.textContent = `[${note.type}] ${note.text}`;
    
    // Compose initial pre-populated tweet
    const tweetText = generateTweetTemplate(note);
    tweetTextarea.value = tweetText;
    
    // Open modal
    tweetModal.classList.add('open');
    tweetTextarea.focus();
    updateCharCount();
}

function closeTweetModal() {
    tweetModal.classList.remove('open');
    activeTweetNote = null;
}

function generateTweetTemplate(note) {
    // Standard template elements
    const tag = `BigQuery ${note.type}`;
    const date = note.date;
    const footer = ` #BigQuery #GoogleCloud\n${note.link}`;
    
    // Calculate space for description
    // Limit is 280. Max length of note text = 280 - (overhead + formatting)
    const overhead = `${tag} (${date}): \n\n${footer}`.length;
    const maxDescLength = 280 - overhead - 5; // buffer
    
    let description = note.text;
    if (description.length > maxDescLength) {
        description = description.substring(0, maxDescLength) + '...';
    }
    
    return `${tag} (${date}): ${description}\n\n${footer}`;
}

function updateCharCount() {
    const count = tweetTextarea.value.length;
    charCounter.textContent = `${count} / 280`;
    
    // Styling classes for char limit alert
    charCounter.className = 'char-count';
    if (count > 280) {
        charCounter.classList.add('danger');
        modalTweetBtn.disabled = true;
    } else if (count > 250) {
        charCounter.classList.add('warning');
        modalTweetBtn.disabled = false;
    } else {
        modalTweetBtn.disabled = false;
    }
}

function postTweet() {
    const text = tweetTextarea.value.trim();
    if (!text) return;
    
    if (text.length > 280) {
        showToast('Tweet exceeds 280 characters limit!', 'error');
        return;
    }
    
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(xUrl, '_blank', 'width=600,height=400,resizable=yes');
    closeTweetModal();
    showToast('Redirected to X / Twitter composer!', 'success');
}

// --- UTILITY FUNCTIONS ---
function copyToClipboard(id) {
    const note = allNotes.find(n => n.id === id);
    if (!note) return;
    
    const textToCopy = `Google BigQuery Release Note (${note.date}) [${note.type}]:\n${note.text}\n\nRead more: ${note.link}`;
    
    navigator.clipboard.writeText(textToCopy)
        .then(() => {
            showToast('Note copied to clipboard!', 'success');
        })
        .catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('Failed to copy to clipboard', 'error');
        });
}

function showToast(message, type = 'success') {
    toastMessage.textContent = message;
    
    // Set appropriate icon
    toastIcon.className = 'toast-icon';
    if (type === 'success') {
        toastIcon.className += ' fa-solid fa-circle-check';
        toastIcon.style.color = '#10b981';
    } else if (type === 'error') {
        toastIcon.className += ' fa-solid fa-circle-exclamation error';
        toastIcon.style.color = '#f43f5e';
    } else { // info
        toastIcon.className += ' fa-solid fa-circle-info';
        toastIcon.style.color = '#6366f1';
    }
    
    // Show toast
    toast.classList.add('show');
    
    // Hide toast after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// --- BOOKMARKING HELPER FUNCTIONS ---
function toggleBookmark(id) {
    const idx = bookmarks.indexOf(id);
    if (idx > -1) {
        bookmarks.splice(idx, 1);
        showToast('Removed from starred!', 'info');
    } else {
        bookmarks.push(id);
        showToast('Added to starred!', 'success');
    }
    try {
        localStorage.setItem('bq_bookmarks', JSON.stringify(bookmarks));
    } catch (e) {
        console.error("Failed to save bookmarks to localStorage:", e);
    }
    updateStarredCount();
    applyFiltersAndRender();
}

function updateStarredCount() {
    const countEl = document.getElementById('starred-count');
    if (countEl) {
        countEl.textContent = bookmarks.length;
    }
}

// --- TEXT HIGHLIGHTING HELPER FUNCTIONS ---
function highlightHTML(htmlString, query) {
    if (!query) return htmlString;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlString;
    
    const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
    const walk = document.createTreeWalker(tempDiv, NodeFilter.SHOW_TEXT, null, false);
    let textNode;
    const nodesToReplace = [];
    
    while (textNode = walk.nextNode()) {
        const val = textNode.nodeValue;
        if (val && val.trim() && regex.test(val)) {
            nodesToReplace.push(textNode);
        }
    }
    
    nodesToReplace.forEach(node => {
        const parent = node.parentNode;
        // Skip elements that shouldn't be highlighted or are already highlighted
        if (!parent || parent.tagName === 'MARK' || parent.tagName === 'SCRIPT' || parent.tagName === 'STYLE') {
            return;
        }
        
        const text = node.nodeValue;
        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        
        text.replace(regex, (match, p1, offset) => {
            if (offset > lastIdx) {
                frag.appendChild(document.createTextNode(text.substring(lastIdx, offset)));
            }
            
            const mark = document.createElement('mark');
            mark.className = 'search-highlight';
            mark.textContent = match;
            frag.appendChild(mark);
            
            lastIdx = offset + match.length;
        });
        
        if (lastIdx < text.length) {
            frag.appendChild(document.createTextNode(text.substring(lastIdx)));
        }
        
        parent.replaceChild(frag, node);
    });
    
    return tempDiv.innerHTML;
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// --- THEME SWITCHER HELPER FUNCTIONS ---
function initTheme() {
    try {
        const savedTheme = localStorage.getItem('bq_theme') || 'dark';
        if (savedTheme === 'light') {
            document.body.classList.add('light-mode');
            if (themeToggle) themeToggle.checked = true;
            if (moonIcon) moonIcon.classList.remove('active');
            if (sunIcon) sunIcon.classList.add('active');
        } else {
            document.body.classList.remove('light-mode');
            if (themeToggle) themeToggle.checked = false;
            if (moonIcon) moonIcon.classList.add('active');
            if (sunIcon) sunIcon.classList.remove('active');
        }
    } catch (e) {
        console.error("Failed to initialize theme from localStorage:", e);
    }
}

function handleThemeToggle(e) {
    const isLightMode = e.target.checked;
    console.log(`BQ Release Notes: Theme toggled. Light mode = ${isLightMode}`);
    
    // Add smooth CSS transition for colors/backgrounds
    document.body.style.transition = 'background-color 0.3s ease, color 0.3s ease';
    
    if (isLightMode) {
        document.body.classList.add('light-mode');
        if (moonIcon) moonIcon.classList.remove('active');
        if (sunIcon) sunIcon.classList.add('active');
        try {
            localStorage.setItem('bq_theme', 'light');
        } catch (err) {
            console.error(err);
        }
    } else {
        document.body.classList.remove('light-mode');
        if (moonIcon) moonIcon.classList.add('active');
        if (sunIcon) sunIcon.classList.remove('active');
        try {
            localStorage.setItem('bq_theme', 'dark');
        } catch (err) {
            console.error(err);
        }
    }
}

// --- CSV EXPORT HELPER FUNCTION ---
function exportToCSV() {
    console.log("BQ Release Notes: Exporting filtered notes to CSV...");
    if (filteredNotes.length === 0) {
        showToast('No notes available to export.', 'error');
        return;
    }
    
    const headers = ['Date', 'Type', 'Content', 'Link'];
    const csvRows = [headers.join(',')];
    
    filteredNotes.forEach(note => {
        const date = `"${note.date.replace(/"/g, '""')}"`;
        const type = `"${note.type.replace(/"/g, '""')}"`;
        const text = `"${note.text.replace(/"/g, '""')}"`;
        const link = `"${note.link.replace(/"/g, '""')}"`;
        csvRows.push([date, type, text, link].join(','));
    });
    
    const csvString = csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `bigquery_release_notes_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    
    link.click();
    document.body.removeChild(link);
    showToast('Exported CSV successfully!', 'success');
}
