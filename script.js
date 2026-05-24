/* ===========================
   VIA ELISE Event Center
   Shared JavaScript
=========================== */

/* ==================
   THEME MANAGEMENT
================== */
const ThemeManager = {
  init() {
    const saved = localStorage.getItem('ve_theme') || 'light';
    this.apply(saved);
    document.querySelectorAll('.theme-toggle').forEach(btn => {
      btn.addEventListener('click', () => this.toggle());
      this.updateIcon(btn, saved);
    });
  },
  apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ve_theme', theme);
    document.querySelectorAll('.theme-toggle').forEach(btn => this.updateIcon(btn, theme));
  },
  toggle() {
    const current = localStorage.getItem('ve_theme') || 'light';
    this.apply(current === 'light' ? 'dark' : 'light');
  },
  updateIcon(btn, theme) {
    btn.innerHTML = theme === 'dark' ? '☀️' : '🌙';
    btn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  }
};

/* ==================
   STORAGE MANAGER
================== */
const Storage = {
  KEYS: { BOOKINGS: 've_bookings', NEXT_ID: 've_next_id' },

  getBookings() {
    try { return JSON.parse(localStorage.getItem(this.KEYS.BOOKINGS)) || []; }
    catch { return []; }
  },

  saveBookings(bookings) {
    localStorage.setItem(this.KEYS.BOOKINGS, JSON.stringify(bookings));
  },

  getNextId() {
    const n = parseInt(localStorage.getItem(this.KEYS.NEXT_ID) || '1');
    localStorage.setItem(this.KEYS.NEXT_ID, n + 1);
    return `BKG-${String(n).padStart(3, '0')}`;
  },

  addBooking(data) {
    const bookings = this.getBookings();
    const booking = {
      id: this.getNextId(),
      ...data,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    bookings.push(booking);
    this.saveBookings(bookings);
    return booking;
  },

  updateBookingStatus(id, status) {
    const bookings = this.getBookings();
    const idx = bookings.findIndex(b => b.id === id);
    if (idx !== -1) {
      bookings[idx].status = status;
      bookings[idx].updatedAt = new Date().toISOString();
      this.saveBookings(bookings);
      return bookings[idx];
    }
    return null;
  },

  getBookingById(id) {
    return this.getBookings().find(b => b.id === id) || null;
  },

  deleteBooking(id) {
    const bookings = this.getBookings().filter(b => b.id !== id);
    this.saveBookings(bookings);
  }
};

/* ==================
   DATE UTILITIES
================== */
const DateUtils = {
  /* Returns array of date strings (YYYY-MM-DD) for event + buffer days */
  getBlockedDates(eventDate, duration) {
    const dates = [];
    const start = new Date(eventDate);
    start.setDate(start.getDate() - 1); // prep day
    for (let i = 0; i <= duration + 1; i++) { // +1 for cleaning day
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      dates.push(this.toYMD(d));
    }
    return dates;
  },

  toYMD(date) {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  formatDisplay(ymd) {
    if (!ymd) return '—';
    const d = new Date(ymd + 'T00:00:00');
    return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
  },

  today() { return this.toYMD(new Date()); },

  addDays(ymd, n) {
    const d = new Date(ymd + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return this.toYMD(d);
  }
};

/* ==================
   CALENDAR ENGINE
================== */
const CalendarEngine = {
  getBlockedMap() {
    const bookings = Storage.getBookings();
    const map = {}; // date -> { type: 'pending'|'approved'|'prep'|'clean', bookingId }

    bookings.forEach(b => {
      if (b.status === 'cancelled') return;
      const dates = DateUtils.getBlockedDates(b.eventDate, parseInt(b.duration) || 1);
      dates.forEach((d, i) => {
        let type;
        if (i === 0) type = 'prep';
        else if (i === dates.length - 1) type = 'clean';
        else type = b.status; // 'pending' or 'approved'

        // Don't overwrite an event day with prep/clean
        if (!map[d] || type === 'pending' || type === 'approved') {
          map[d] = { type, bookingId: b.id, status: b.status };
        }
      });
    });
    return map;
  },

  isDateAvailable(ymd) {
    const map = this.getBlockedMap();
    return !map[ymd];
  },

  hasPendingConflict(eventDate, duration) {
    const newDates = DateUtils.getBlockedDates(eventDate, duration);
    const map = this.getBlockedMap();
    return newDates.some(d => map[d]);
  }
};

/* ==================
   FORM VALIDATION
================== */
const Validate = {
  required(val) { return val !== null && val !== undefined && String(val).trim() !== ''; },
  phone(val) { return /^[0-9]{11}$/.test(String(val).trim()); },
  email(val) {
    if (!val || val.trim() === '') return true; // optional
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  },
  positiveInt(val) { return Number.isInteger(Number(val)) && Number(val) > 0; },

  showError(input, msg) {
    input.classList.add('error');
    let errEl = input.parentElement.querySelector('.form-error');
    if (!errEl) {
      errEl = document.createElement('span');
      errEl.className = 'form-error';
      input.parentElement.appendChild(errEl);
    }
    errEl.textContent = msg;
    errEl.style.display = 'block';
  },

  clearError(input) {
    input.classList.remove('error');
    const errEl = input.parentElement.querySelector('.form-error');
    if (errEl) errEl.style.display = 'none';
  },

  clearAll(form) {
    form.querySelectorAll('.form-control').forEach(i => this.clearError(i));
  }
};

/* ==================
   NAVBAR
================== */
function initNavbar() {
  const hamburger = document.querySelector('.nav-hamburger');
  const navLinks = document.querySelector('.nav-links');
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      navLinks.classList.toggle('mobile-open');
    });
  }

  // Scroll effect
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.style.boxShadow = window.scrollY > 40
        ? '0 4px 30px rgba(90,60,30,0.12)'
        : 'none';
    });
  }

  // Active link
  const path = window.location.pathname.split('/').pop();
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    if (href === path || (path === '' && href === 'index.html')) {
      a.classList.add('active');
    }
  });
}

/* ==================
   ADMIN AUTH
================== */
const AdminAuth = {
  PASSWORD: 'mjpogi',
  KEY: 've_admin_auth',

  isAuthenticated() {
    return sessionStorage.getItem(this.KEY) === '1';
  },

  prompt(onSuccess) {
    const pwd = window.prompt('🔐 Enter Admin Password:');
    if (pwd === null) { window.location.href = 'index.html'; return; }
    if (pwd === this.PASSWORD) {
      sessionStorage.setItem(this.KEY, '1');
      if (onSuccess) onSuccess();
    } else {
      alert('❌ Incorrect password. Access denied.');
      window.location.href = 'index.html';
    }
  },

  guard() {
    if (!this.isAuthenticated()) {
      this.prompt(() => {}); // page will reload or proceed
    }
  },

  logout() {
    sessionStorage.removeItem(this.KEY);
    window.location.href = 'index.html';
  }
};

/* ==================
   TOAST NOTIFICATIONS
================== */
const Toast = {
  container: null,

  init() {
    if (!document.getElementById('toast-container')) {
      const el = document.createElement('div');
      el.id = 'toast-container';
      el.style.cssText = `
        position: fixed; top: 1.5rem; right: 1.5rem; z-index: 9999;
        display: flex; flex-direction: column; gap: 0.6rem;
      `;
      document.body.appendChild(el);
      this.container = el;
    } else {
      this.container = document.getElementById('toast-container');
    }
  },

  show(msg, type = 'info', duration = 3500) {
    if (!this.container) this.init();
    const toast = document.createElement('div');
    const colors = {
      info: 'rgba(201,168,76,0.95)',
      success: 'rgba(76,175,130,0.95)',
      error: 'rgba(201,76,76,0.95)'
    };
    toast.style.cssText = `
      background: ${colors[type] || colors.info};
      color: white; padding: 0.85rem 1.5rem;
      border-radius: 8px; font-size: 0.85rem; font-weight: 500;
      box-shadow: 0 4px 20px rgba(0,0,0,0.2);
      animation: slideDown 0.3s ease;
      max-width: 320px; font-family: 'Montserrat', sans-serif;
    `;
    toast.textContent = msg;
    this.container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
};

/* ==================
   MODAL UTILITY
================== */
function openModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.add('open'); document.body.style.overflow = 'hidden'; }
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.remove('open'); document.body.style.overflow = ''; }
}

document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-backdrop')) {
    e.target.classList.remove('open');
    document.body.style.overflow = '';
  }
  if (e.target.classList.contains('modal-close') || e.target.dataset.dismiss === 'modal') {
    const modal = e.target.closest('.modal-backdrop');
    if (modal) { modal.classList.remove('open'); document.body.style.overflow = ''; }
  }
});

/* ==================
   BOOKING ACTIONS
   (admin use only)
================== */
function approveBooking(id) {
  Storage.updateBookingStatus(id, 'approved');
  Toast.show(`✔ Booking ${id} approved.`, 'success');
  // Re-render whichever calendar is on the page
  if (document.getElementById('adminCalendar')) renderCalendar('admin');
  if (typeof loadDashboard === 'function') loadDashboard();
}

function cancelBooking(id) {
  Storage.updateBookingStatus(id, 'cancelled');
  Toast.show(`Booking ${id} cancelled.`, 'info');
  if (document.getElementById('adminCalendar')) renderCalendar('admin');
  if (typeof loadDashboard === 'function') loadDashboard();
}

/* ==================
   SHARED CALENDAR
   renderCalendar(mode)
   mode: "guest" | "admin"
================== */
const SharedCalendar = {
  year: new Date().getFullYear(),
  month: new Date().getMonth(),

  MONTHS: ['January','February','March','April','May','June',
           'July','August','September','October','November','December'],

  /* Determine container id by mode */
  containerId(mode) {
    return mode === 'admin' ? 'adminCalendar' : 'guestCalendar';
  },

  render(mode) {
    const containerId = this.containerId(mode);
    const container = document.getElementById(containerId);
    if (!container) return;

    const blockedMap = CalendarEngine.getBlockedMap();
    const todayStr   = DateUtils.today();
    const y = this.year, m = this.month;

    const firstDay    = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    // Build day cells HTML
    let cellsHTML = '';
    // Empty leading cells
    for (let i = 0; i < firstDay; i++) {
      cellsHTML += `<div class="cal-cell empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const ymd     = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isPast  = ymd < todayStr;
      const isToday = ymd === todayStr;
      const blocked = blockedMap[ymd];

      let cls = 'cal-cell';
      let tooltip = '';
      let actionHTML = '';
      let bookingId = blocked ? blocked.bookingId : null;

      if (isPast) {
        cls += ' past';
      } else if (blocked) {
        const t = blocked.type;
        if (t === 'prep' || t === 'clean') {
          cls += ' prep';
          tooltip = t === 'prep' ? 'Preparation day' : 'Cleanup day';
        } else if (t === 'approved' || blocked.status === 'approved') {
          cls += ' approved';
          tooltip = 'Booked';
          // Admin: show cancel button only
          if (mode === 'admin') {
            actionHTML = `
              <div class="cal-action-btns">
                <button class="cal-btn cal-btn-cancel"
                  onclick="event.stopPropagation();adminCancelPrompt('${bookingId}')">✖</button>
              </div>`;
          }
        } else {
          // pending
          cls += ' pending';
          tooltip = 'Pending reservation';
          if (mode === 'admin') {
            actionHTML = `
              <div class="cal-action-btns">
                <button class="cal-btn cal-btn-approve"
                  onclick="event.stopPropagation();approveBooking('${bookingId}')">✔</button>
                <button class="cal-btn cal-btn-cancel"
                  onclick="event.stopPropagation();adminCancelPrompt('${bookingId}')">✖</button>
              </div>`;
          }
        }
      } else {
        cls += ' available';
        tooltip = `${this.MONTHS[m]} ${d} — Available`;
        if (mode === 'guest') {
          // Clicking available day goes to booking form
          cls += ' cal-clickable';
        }
      }

      if (isToday) cls += ' today';

      cellsHTML += `
        <div class="${cls}" title="${tooltip}">
          <span class="cal-day-num">${d}</span>
          ${actionHTML}
        </div>`;
    }

    // Navigation buttons
    const prevDisabled = (y < new Date().getFullYear() ||
      (y === new Date().getFullYear() && m <= new Date().getMonth()))
      ? 'disabled' : '';

    container.innerHTML = `
      <div class="cal-card-inner">
        <div class="cal-header">
          <h3 class="cal-month-label">${this.MONTHS[m]} ${y}</h3>
          <div class="cal-nav">
            <button class="cal-nav-btn" onclick="SharedCalendar.changeMonth('${mode}',-1)" ${prevDisabled}>‹</button>
            <button class="cal-nav-btn cal-today-btn" onclick="SharedCalendar.goToday('${mode}')">Today</button>
            <button class="cal-nav-btn" onclick="SharedCalendar.changeMonth('${mode}',1)">›</button>
          </div>
        </div>
        <div class="cal-days-header">
          ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d =>
            `<div class="cal-day-name">${d}</div>`).join('')}
        </div>
        <div class="cal-grid ${mode === 'admin' ? 'cal-admin-grid' : ''}">
          ${cellsHTML}
        </div>
        ${mode === 'guest' ? `
        <div class="cal-cta">
          <p class="muted mb-3">Green dates are available for booking.</p>
          <a href="booking.html" class="btn btn-gold">Book Your Event ›</a>
        </div>` : `
        <div class="cal-admin-legend">
          <span class="cal-legend-item"><span class="cal-ldot" style="background:var(--cal-available)"></span>Available</span>
          <span class="cal-legend-item"><span class="cal-ldot" style="background:var(--cal-pending)"></span>Pending</span>
          <span class="cal-legend-item"><span class="cal-ldot" style="background:var(--cal-approved)"></span>Approved</span>
          <span class="cal-legend-item"><span class="cal-ldot" style="background:var(--cal-prep)"></span>Prep/Cleanup</span>
        </div>`}
      </div>
    `;

    // Guest: clicking available day navigates to booking
    if (mode === 'guest') {
      container.querySelectorAll('.cal-clickable').forEach(cell => {
        cell.style.cursor = 'pointer';
        cell.addEventListener('click', () => { window.location.href = 'booking.html'; });
      });
    }
  },

  changeMonth(mode, dir) {
    this.month += parseInt(dir);
    if (this.month < 0)  { this.month = 11; this.year--; }
    if (this.month > 11) { this.month = 0;  this.year++; }
    this.render(mode);
  },

  goToday(mode) {
    const now = new Date();
    this.year  = now.getFullYear();
    this.month = now.getMonth();
    this.render(mode);
  }
};

/* Public-facing shorthand called by each page */
function renderCalendar(mode) {
  SharedCalendar.render(mode);
}

/* Admin cancel with inline confirm (no redirect, no modal dependency) */
function adminCancelPrompt(id) {
  const b = Storage.getBookingById(id);
  if (!b) return;
  if (confirm(`Cancel booking ${id} for ${b.name}?\nThe dates will be freed.`)) {
    cancelBooking(id);
  }
}

/* ==================
   INIT ON LOAD
================== */
document.addEventListener('DOMContentLoaded', () => {
  ThemeManager.init();
  initNavbar();
  Toast.init();
});
