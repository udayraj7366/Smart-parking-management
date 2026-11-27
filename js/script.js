/* ==========================================================================
   SmartPark - Smart Parking Management System
   Demo User/Admin Auth, 1 min - 1 week Duration, Charts & LocalStorage
   ========================================================================== */

(function () {
  "use strict";

  // -------------------- CONSTANTS & CONFIGURATION --------------------
  const STORAGE_KEYS = {
    BOOKINGS: "smartpark_bookings_v2",
    MESSAGES: "smartpark_contact_messages_v2",
    USERS: "smartpark_users_v2",
    CURRENT_USER: "smartpark_current_user_v2",
    ADMIN_SESSION: "smartpark_admin_session_v2",
    INITIALIZED: "smartpark_initialized_v2"
  };

  // Demo Admin Credentials (Frontend Simulation Only)
  const DEMO_ADMIN = {
    username: "admin",
    password: "admin123"
  };

  // Default Demo Customer Account
  const DEMO_USER = {
    name: "Priya Nair",
    email: "user@smartpark.demo",
    phone: "9845012345",
    password: "user123"
  };

  const RATES = {
    Car: 20,
    Bike: 10
  };

  const ZONES = [
    { name: "Zone A", prefix: "A", count: 10 },
    { name: "Zone B", prefix: "B", count: 10 }
  ];

  // Build 20 slots: A1..A10 and B1..B10
  const ALL_SLOTS = ZONES.flatMap((zone) =>
    Array.from({ length: zone.count }, (_, idx) => ({
      id: `${zone.prefix}${idx + 1}`,
      zone: zone.name
    }))
  );

  const ACTIVE_STATUSES = new Set(["Upcoming", "Running"]);

  // -------------------- APPLICATION STATE --------------------
  let state = {
    bookings: [],
    contactMessages: [],
    users: [],
    currentUser: null,
    adminAuthenticated: false,
    adminLocked: false,
    selectedSlotId: null,
    currentPage: "dashboard",
    confirmCallback: null
  };

  // -------------------- SECURITY & FORMATTING HELPERS --------------------

  /**
   * Escapes user-entered HTML characters before injecting into DOM.
   */
  function escapeHTML(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Escapes values for RFC-4180 CSV export.
   */
  function escapeCSV(value) {
    const str = String(value ?? "");
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function getDateStringWithOffset(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getTodayDateString() {
    return getDateStringWithOffset(0);
  }

  function getCurrentTimeString() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }

  function formatArrival(dateStr, timeStr) {
    if (!dateStr) return "-";
    const [, m, d] = dateStr.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const dateLabel = `${d} ${months[(m || 1) - 1] || ""}`;

    if (!timeStr) return dateLabel;
    const [hh, mm] = timeStr.split(":").map(Number);
    const period = hh >= 12 ? "pm" : "am";
    const h12 = hh % 12 || 12;
    return `${dateLabel}, ${h12}:${String(mm || 0).padStart(2, "0")} ${period}`;
  }

  /**
   * Computes duration in minutes, readable label, and fee for:
   * - minutes: 1 to 59 min (pro-rata with ₹1 minimum)
   * - hours: 1 to 24 hrs
   * - week: 1 week (7 days = 168 hrs = 10080 min)
   */
  function calculateParkingCharge(vehicleType, unit, rawValue) {
    const ratePerHour = RATES[vehicleType] || RATES.Car;
    let totalMinutes = 0;
    let label = "";

    if (unit === "minutes") {
      const mins = Math.min(59, Math.max(1, parseInt(rawValue, 10) || 1));
      totalMinutes = mins;
      label = `${mins} min`;
    } else if (unit === "week") {
      totalMinutes = 7 * 24 * 60; // 10,080 minutes (168 hours)
      label = "1 week (7 days)";
    } else {
      const hrs = Math.min(24, Math.max(1, parseInt(rawValue, 10) || 1));
      totalMinutes = hrs * 60;
      label = hrs === 1 ? "1 hour" : `${hrs} hours`;
    }

    const totalFee = Math.max(1, Math.round((ratePerHour * totalMinutes) / 60));
    return { ratePerHour, totalMinutes, label, totalFee };
  }

  function getBookingDurationDisplay(booking) {
    if (booking.durationLabel) return booking.durationLabel;
    return `${booking.duration || 1} h`;
  }

  function generateUniqueBookingId() {
    const existingIds = new Set(state.bookings.map((b) => b.id));
    let num = 1001 + state.bookings.length;
    while (existingIds.has(`SP-${num}`)) {
      num += 1;
    }
    return `SP-${num}`;
  }

  function getOccupiedSlotSet() {
    const occupied = new Set();
    for (const b of state.bookings) {
      if (ACTIVE_STATUSES.has(b.status)) {
        occupied.add(b.slotId);
      }
    }
    return occupied;
  }

  function getSlotStatus(slotId) {
    if (getOccupiedSlotSet().has(slotId)) return "Booked";
    if (state.selectedSlotId === slotId) return "Selected";
    return "Available";
  }

  // -------------------- SAMPLE DATA & STORAGE --------------------

  function createSampleBookings() {
    const today = getDateStringWithOffset(0);
    const yesterday = getDateStringWithOffset(-1);
    const twoDaysAgo = getDateStringWithOffset(-2);

    return [
      {
        id: "SP-1007",
        userEmail: DEMO_USER.email,
        customerName: "Priya Nair",
        customerPhone: "9845012345",
        vehicleNumber: "KA 01 MN 4821",
        vehicleType: "Car",
        slotId: "A7",
        zone: "Zone A",
        date: today,
        entryTime: "23:25",
        durationUnit: "hours",
        duration: 3,
        durationMinutes: 180,
        durationLabel: "3 hours",
        ratePerHour: 20,
        totalFee: 60,
        status: "Upcoming",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1006",
        userEmail: "aman@example.com",
        customerName: "Aman Verma",
        customerPhone: "9877665544",
        vehicleNumber: "DL 8 SAB 2290",
        vehicleType: "Bike",
        slotId: "B2",
        zone: "Zone B",
        date: today,
        entryTime: "20:55",
        durationUnit: "hours",
        duration: 2,
        durationMinutes: 120,
        durationLabel: "2 hours",
        ratePerHour: 10,
        totalFee: 20,
        status: "Running",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1005",
        userEmail: "rohan@example.com",
        customerName: "Rohan Mehta",
        customerPhone: "9900011122",
        vehicleNumber: "MH 12 AB 1234",
        vehicleType: "Car",
        slotId: "A3",
        zone: "Zone A",
        date: today,
        entryTime: "20:25",
        durationUnit: "hours",
        duration: 4,
        durationMinutes: 240,
        durationLabel: "4 hours",
        ratePerHour: 20,
        totalFee: 80,
        status: "Running",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1004",
        userEmail: "karan@example.com",
        customerName: "Karan Shah",
        customerPhone: "9898989898",
        vehicleNumber: "GJ 05 KL 3301",
        vehicleType: "Bike",
        slotId: "B5",
        zone: "Zone B",
        date: today,
        entryTime: "18:25",
        durationUnit: "hours",
        duration: 2,
        durationMinutes: 120,
        durationLabel: "2 hours",
        ratePerHour: 10,
        totalFee: 20,
        status: "Cancelled",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1003",
        userEmail: DEMO_USER.email,
        customerName: "Priya Nair",
        customerPhone: "9845012345",
        vehicleNumber: "MH 14 XY 0098",
        vehicleType: "Car",
        slotId: "A1",
        zone: "Zone A",
        date: yesterday,
        entryTime: "19:25",
        durationUnit: "hours",
        duration: 6,
        durationMinutes: 360,
        durationLabel: "6 hours",
        ratePerHour: 20,
        totalFee: 120,
        status: "Completed",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1002",
        userEmail: "vikram@example.com",
        customerName: "Vikram Rao",
        customerPhone: "9711122233",
        vehicleNumber: "TS 09 EF 4120",
        vehicleType: "Bike",
        slotId: "B8",
        zone: "Zone B",
        date: yesterday,
        entryTime: "14:15",
        durationUnit: "hours",
        duration: 3,
        durationMinutes: 180,
        durationLabel: "3 hours",
        ratePerHour: 10,
        totalFee: 30,
        status: "Completed",
        isSample: true,
        createdAt: new Date().toISOString()
      },
      {
        id: "SP-1001",
        userEmail: "sneha@example.com",
        customerName: "Sneha Kapoor",
        customerPhone: "9811100099",
        vehicleNumber: "UP 32 GH 7810",
        vehicleType: "Car",
        slotId: "A9",
        zone: "Zone A",
        date: twoDaysAgo,
        entryTime: "11:30",
        durationUnit: "hours",
        duration: 9,
        durationMinutes: 540,
        durationLabel: "9 hours",
        ratePerHour: 20,
        totalFee: 180,
        status: "Completed",
        isSample: true,
        createdAt: new Date().toISOString()
      }
    ];
  }

  function loadStateFromStorage() {
    try {
      const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
      const rawBookings = localStorage.getItem(STORAGE_KEYS.BOOKINGS);

      if (!initialized && !rawBookings) {
        state.bookings = createSampleBookings();
        localStorage.setItem(STORAGE_KEYS.INITIALIZED, "true");
        saveBookingsToStorage();
      } else {
        const parsed = rawBookings ? JSON.parse(rawBookings) : [];
        state.bookings = Array.isArray(parsed) ? parsed : [];
      }
    } catch (err) {
      console.error("Failed to read bookings:", err);
      state.bookings = [];
    }

    try {
      const rawUsers = localStorage.getItem(STORAGE_KEYS.USERS);
      const parsedUsers = rawUsers ? JSON.parse(rawUsers) : [];
      state.users = Array.isArray(parsedUsers) && parsedUsers.length > 0 ? parsedUsers : [{ ...DEMO_USER }];
      if (!rawUsers) {
        localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(state.users));
      }
    } catch (err) {
      state.users = [{ ...DEMO_USER }];
    }

    try {
      const rawCurUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      state.currentUser = rawCurUser ? JSON.parse(rawCurUser) : null;
    } catch (err) {
      state.currentUser = null;
    }

    state.adminAuthenticated = localStorage.getItem(STORAGE_KEYS.ADMIN_SESSION) === "true";

    try {
      const rawMsgs = localStorage.getItem(STORAGE_KEYS.MESSAGES);
      const parsedMsgs = rawMsgs ? JSON.parse(rawMsgs) : [];
      state.contactMessages = Array.isArray(parsedMsgs) ? parsedMsgs : [];
    } catch (err) {
      state.contactMessages = [];
    }
  }

  function saveBookingsToStorage() {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(state.bookings));
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, "true");
  }

  function saveUsersToStorage() {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(state.users));
  }

  function saveCurrentUserSession(user) {
    state.currentUser = user;
    if (user) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  }

  function saveAdminSession(isAuth) {
    state.adminAuthenticated = isAuth;
    if (isAuth) {
      localStorage.setItem(STORAGE_KEYS.ADMIN_SESSION, "true");
    } else {
      localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
    }
  }

  function saveMessagesToStorage() {
    localStorage.setItem(STORAGE_KEYS.MESSAGES, JSON.stringify(state.contactMessages));
  }

  // -------------------- TOASTS & MODALS --------------------

  function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  function openConfirmModal({ title, message, confirmText = "Confirm", onConfirm }) {
    document.getElementById("confirmTitle").textContent = title;
    document.getElementById("confirmMessage").textContent = message;
    document.getElementById("confirmProceedBtn").textContent = confirmText;
    state.confirmCallback = onConfirm;
    document.getElementById("confirmModal").classList.remove("hidden");
  }

  function closeConfirmModal() {
    state.confirmCallback = null;
    document.getElementById("confirmModal").classList.add("hidden");
  }

  function openReceiptModal(booking) {
    const container = document.getElementById("receiptDetails");
    container.innerHTML = `
      <div class="receipt-row"><span>Booking ID</span><strong class="mono-id">${escapeHTML(booking.id)}</strong></div>
      <div class="receipt-row"><span>Customer</span><strong>${escapeHTML(booking.customerName)}</strong></div>
      <div class="receipt-row"><span>Vehicle</span><strong>${escapeHTML(booking.vehicleNumber)} (${escapeHTML(booking.vehicleType)})</strong></div>
      <div class="receipt-row"><span>Assigned Bay</span><strong>${escapeHTML(booking.slotId)} (${escapeHTML(booking.zone)})</strong></div>
      <div class="receipt-row"><span>Arrival</span><strong>${escapeHTML(formatArrival(booking.date, booking.entryTime))}</strong></div>
      <div class="receipt-row"><span>Duration</span><strong>${escapeHTML(getBookingDurationDisplay(booking))}</strong></div>
      <div class="receipt-row"><span>Total Fee</span><strong class="text-amber">&#8377;${escapeHTML(booking.totalFee)}</strong></div>
    `;
    document.getElementById("receiptModal").classList.remove("hidden");
  }

  function closeReceiptModal() {
    document.getElementById("receiptModal").classList.add("hidden");
  }

  // -------------------- USER & ADMIN AUTHENTICATION --------------------

  function openUserAuthModal(mode = "login") {
    switchAuthTab(mode);
    document.getElementById("userLoginError").classList.add("hidden");
    document.getElementById("userRegisterError").classList.add("hidden");
    document.getElementById("userAuthModal").classList.remove("hidden");
  }

  function closeUserAuthModal() {
    document.getElementById("userAuthModal").classList.add("hidden");
  }

  function switchAuthTab(mode) {
    const isLogin = mode === "login";
    document.getElementById("tabUserLogin").classList.toggle("active", isLogin);
    document.getElementById("tabUserRegister").classList.toggle("active", !isLogin);
    document.getElementById("userLoginForm").classList.toggle("hidden", !isLogin);
    document.getElementById("userRegisterForm").classList.toggle("hidden", isLogin);
  }

  function prefillBookingCustomerFromUser() {
    if (!state.currentUser) return;
    const nameInput = document.getElementById("customerName");
    const phoneInput = document.getElementById("customerPhone");
    if (!nameInput.value.trim()) nameInput.value = state.currentUser.name || "";
    if (!phoneInput.value.trim()) phoneInput.value = state.currentUser.phone || "";
  }

  function handleUserLoginSubmit(event) {
    event.preventDefault();
    const errBox = document.getElementById("userLoginError");
    errBox.classList.add("hidden");

    const email = document.getElementById("loginEmail").value.trim().toLowerCase();
    const password = document.getElementById("loginPassword").value;

    const matched = state.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password
    );

    if (!matched) {
      return showFormError(errBox, "Invalid email or password. Try demo user or register a new account.");
    }

    saveCurrentUserSession({ name: matched.name, email: matched.email, phone: matched.phone || "" });
    document.getElementById("userLoginForm").reset();
    closeUserAuthModal();
    prefillBookingCustomerFromUser();
    renderApp();
    showToast(`Welcome back, ${matched.name}!`, "success");
  }

  function handleUserRegisterSubmit(event) {
    event.preventDefault();
    const errBox = document.getElementById("userRegisterError");
    errBox.classList.add("hidden");

    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim().toLowerCase();
    const phone = document.getElementById("regPhone").value.trim();
    const password = document.getElementById("regPassword").value;

    if (name.length < 2) return showFormError(errBox, "Please enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showFormError(errBox, "Please enter a valid email address.");
    if (password.length < 4) return showFormError(errBox, "Password must be at least 4 characters.");
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return showFormError(errBox, "An account with this email already exists. Please log in instead.");
    }

    const newUser = { name, email, phone, password };
    state.users.push(newUser);
    saveUsersToStorage();
    saveCurrentUserSession({ name, email, phone });

    document.getElementById("userRegisterForm").reset();
    closeUserAuthModal();
    prefillBookingCustomerFromUser();
    renderApp();
    showToast(`Account created! Signed in as ${name}.`, "success");
  }

  function signInDemoUserQuick() {
    saveCurrentUserSession({
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      phone: DEMO_USER.phone
    });
    closeUserAuthModal();
    prefillBookingCustomerFromUser();
    renderApp();
    showToast(`Signed in as Demo User (${DEMO_USER.name}).`, "success");
  }

  function handleUserLogout() {
    saveCurrentUserSession(null);
    renderApp();
    showToast("Signed out of user account.", "info");
  }

  function handleAdminLoginSubmit(event) {
    event.preventDefault();
    const errBox = document.getElementById("adminLoginError");
    errBox.classList.add("hidden");

    const username = document.getElementById("adminUsername").value.trim();
    const password = document.getElementById("adminPassword").value;

    if (username !== DEMO_ADMIN.username || password !== DEMO_ADMIN.password) {
      return showFormError(errBox, "Invalid demo admin credentials. Use admin / admin123.");
    }

    saveAdminSession(true);
    state.adminLocked = false;
    document.getElementById("adminLoginForm").reset();
    renderApp();
    showToast("Signed in to Demo Admin Panel.", "success");
  }

  function handleAdminLogout() {
    saveAdminSession(false);
    state.adminLocked = false;
    renderApp();
    showToast("Signed out of Admin Panel.", "info");
  }

  // -------------------- NAVIGATION --------------------

  function navigateTo(pageKey) {
    const targetSection = document.getElementById(`page-${pageKey}`);
    if (!targetSection) return;

    state.currentPage = pageKey;
    document.querySelectorAll(".page-view").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `page-${pageKey}`);
    });

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.page === pageKey);
    });

    document.getElementById("mobileNavDrawer").classList.add("hidden");
    document.getElementById("menuToggleBtn").setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // -------------------- SLOT & DURATION LOGIC --------------------

  function handleSlotClick(slotId) {
    if (getOccupiedSlotSet().has(slotId)) {
      showToast(`Bay ${slotId} is currently occupied. Please pick a green available bay.`, "error");
      return;
    }

    state.selectedSlotId = state.selectedSlotId === slotId ? null : slotId;
    const slotSelect = document.getElementById("slotSelect");
    if (slotSelect) slotSelect.value = state.selectedSlotId || "";

    renderAllSlotMaps();
    updateDashboardSelectionBar();
    updateFeeCalculation();
  }

  function configureDurationInputForUnit(unitSelect, valueInput) {
    const unit = unitSelect.value;
    if (unit === "minutes") {
      valueInput.min = "1";
      valueInput.max = "59";
      valueInput.disabled = false;
      const cur = parseInt(valueInput.value, 10) || 15;
      if (cur > 59) valueInput.value = "30";
      if (cur < 1) valueInput.value = "1";
    } else if (unit === "week") {
      valueInput.min = "1";
      valueInput.max = "1";
      valueInput.value = "1";
      valueInput.disabled = true;
    } else {
      valueInput.min = "1";
      valueInput.max = "24";
      valueInput.disabled = false;
      const cur = parseInt(valueInput.value, 10) || 2;
      if (cur > 24) valueInput.value = "24";
      if (cur < 1) valueInput.value = "1";
    }
  }

  function updateFeeCalculation() {
    const vehicleEl = document.querySelector('input[name="vehicleType"]:checked');
    const vehicleType = vehicleEl ? vehicleEl.value : "Car";
    const unit = document.getElementById("durationUnit").value;
    const rawVal = document.getElementById("parkingDuration").value;

    const { ratePerHour, label, totalFee } = calculateParkingCharge(vehicleType, unit, rawVal);

    const slotLabel = state.selectedSlotId
      ? `${state.selectedSlotId} (${state.selectedSlotId.startsWith("A") ? "Zone A" : "Zone B"})`
      : "Not Selected";

    document.getElementById("feeSlotDisplay").textContent = slotLabel;
    document.getElementById("feeRateDisplay").textContent = `₹${ratePerHour} / hour (${vehicleType})`;
    document.getElementById("feeDurationDisplay").textContent = label;
    document.getElementById("feeTotalDisplay").textContent = `₹${totalFee}`;
  }

  function updateStandaloneCalculator() {
    const vehicleEl = document.querySelector('input[name="calcVehicleType"]:checked');
    const vehicleType = vehicleEl ? vehicleEl.value : "Car";
    const unit = document.getElementById("calcDurationUnit").value;
    const rawVal = document.getElementById("calcDuration").value;

    const { ratePerHour, label, totalFee } = calculateParkingCharge(vehicleType, unit, rawVal);

    document.getElementById("calcRateValue").textContent = `₹${ratePerHour} / hr`;
    document.getElementById("calcDurationValue").textContent = label;
    document.getElementById("calcTotalValue").textContent = `₹${totalFee}`;
  }

  function renderTariffReferenceTable() {
    const tbody = document.getElementById("calcBreakdownTable");
    const rows = [
      { label: "1 min", unit: "minutes", val: 1 },
      { label: "15 min", unit: "minutes", val: 15 },
      { label: "30 min", unit: "minutes", val: 30 },
      { label: "1 hour", unit: "hours", val: 1 },
      { label: "2 hours", unit: "hours", val: 2 },
      { label: "6 hours", unit: "hours", val: 6 },
      { label: "12 hours", unit: "hours", val: 12 },
      { label: "24 hours", unit: "hours", val: 24 },
      { label: "1 week (7 days)", unit: "week", val: 1 }
    ];

    tbody.innerHTML = rows
      .map((r) => {
        const carFee = calculateParkingCharge("Car", r.unit, r.val).totalFee;
        const bikeFee = calculateParkingCharge("Bike", r.unit, r.val).totalFee;
        return `
          <tr>
            <td><strong>${escapeHTML(r.label)}</strong></td>
            <td>&#8377;${carFee}</td>
            <td>&#8377;${bikeFee}</td>
          </tr>
        `;
      })
      .join("");
  }

  // -------------------- RENDERING --------------------

  function renderAuthGatesAndNavbar() {
    const loggedIn = Boolean(state.currentUser);

    // Navbar user session display
    document.getElementById("navLoggedOutGroup").classList.toggle("hidden", loggedIn);
    document.getElementById("navLoggedInGroup").classList.toggle("hidden", !loggedIn);
    if (loggedIn) {
      document.getElementById("navSessionBadge").textContent = state.currentUser.name;
      document.getElementById("bookingSignedInUser").textContent = `${state.currentUser.name} (${state.currentUser.email})`;
    }

    // Booking page gate
    document.getElementById("bookingAuthGate").classList.toggle("hidden", loggedIn);
    document.getElementById("bookingWorkspace").classList.toggle("hidden", !loggedIn);

    // My Bookings page gate
    document.getElementById("myBookingsAuthGate").classList.toggle("hidden", loggedIn);
    document.getElementById("myBookingsToolbar").classList.toggle("hidden", !loggedIn);
    document.getElementById("myBookingsPanel").classList.toggle("hidden", !loggedIn);

    // Admin login gate
    document.getElementById("adminAuthGate").classList.toggle("hidden", state.adminAuthenticated);
    document.getElementById("adminWorkspace").classList.toggle("hidden", !state.adminAuthenticated);
  }

  function renderSlotMapInto(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const occupied = getOccupiedSlotSet();

    container.innerHTML = ZONES.map((zone) => {
      const zoneSlots = ALL_SLOTS.filter((s) => s.zone === zone.name);
      const freeCount = zoneSlots.filter((s) => !occupied.has(s.id)).length;

      const tiles = zoneSlots
        .map((slot) => {
          const status = getSlotStatus(slot.id);
          return `
            <button type="button" class="slot-tile ${status.toLowerCase()}" data-slot-id="${escapeHTML(slot.id)}">
              <span class="slot-tile-id">${escapeHTML(slot.id)}</span>
              <span class="slot-tile-state">${escapeHTML(status)}</span>
            </button>
          `;
        })
        .join("");

      return `
        <div class="zone-block">
          <div class="zone-header">
            <span class="zone-title">${escapeHTML(zone.name)}</span>
            <span class="zone-meta">${freeCount} / ${zone.count} Available</span>
          </div>
          <div class="slots-grid">${tiles}</div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".slot-tile").forEach((tile) => {
      tile.addEventListener("click", () => handleSlotClick(tile.dataset.slotId));
    });
  }

  function populateSlotDropdown() {
    const select = document.getElementById("slotSelect");
    if (!select) return;

    const occupied = getOccupiedSlotSet();
    const opts = ['<option value="">-- Select an available slot or click on map --</option>'];

    for (const zone of ZONES) {
      opts.push(`<optgroup label="${escapeHTML(zone.name)}">`);
      for (const slot of ALL_SLOTS.filter((s) => s.zone === zone.name)) {
        const isBooked = occupied.has(slot.id);
        opts.push(
          `<option value="${escapeHTML(slot.id)}" ${isBooked ? "disabled" : ""}>${escapeHTML(slot.id)}${isBooked ? " (Booked)" : " — Available"}</option>`
        );
      }
      opts.push("</optgroup>");
    }

    select.innerHTML = opts.join("");
    if (state.selectedSlotId && !occupied.has(state.selectedSlotId)) {
      select.value = state.selectedSlotId;
    } else {
      if (state.selectedSlotId && occupied.has(state.selectedSlotId)) {
        state.selectedSlotId = null;
      }
      select.value = "";
    }
  }

  function renderAllSlotMaps() {
    renderSlotMapInto("dashboardSlotMap");
    renderSlotMapInto("bookingSlotMap");
    populateSlotDropdown();
  }

  function updateDashboardSelectionBar() {
    const bar = document.getElementById("dashSelectionBar");
    const label = document.getElementById("dashSelectedSlotText");
    const vizSelected = document.getElementById("vizSelectedLabel");

    if (state.selectedSlotId) {
      const zone = state.selectedSlotId.startsWith("A") ? "Zone A" : "Zone B";
      label.textContent = `${state.selectedSlotId} (${zone})`;
      vizSelected.textContent = state.selectedSlotId;
      bar.classList.remove("hidden");
    } else {
      vizSelected.textContent = "None";
      bar.classList.add("hidden");
    }
  }

  function getStatusPillClass(status) {
    switch (status) {
      case "Upcoming":
        return "status-upcoming";
      case "Running":
        return "status-running";
      case "Completed":
        return "status-completed";
      default:
        return "status-cancelled";
    }
  }

  function renderDashboard() {
    const totalSlots = ALL_SLOTS.length;
    const occupiedSet = getOccupiedSlotSet();
    const occupiedCount = occupiedSet.size;
    const availableCount = totalSlots - occupiedCount;
    const activeCount = state.bookings.filter((b) => ACTIVE_STATUSES.has(b.status)).length;
    const pct = Math.round((occupiedCount / totalSlots) * 100);

    // Show active count for current user if signed in, else overall active count
    const myActiveCount = state.currentUser
      ? state.bookings.filter(
          (b) => ACTIVE_STATUSES.has(b.status) && b.userEmail === state.currentUser.email
        ).length
      : activeCount;

    document.getElementById("topbarAvailableText").textContent = `${availableCount} / ${totalSlots} Available`;
    document.getElementById("navActiveCount").textContent = String(myActiveCount);

    document.getElementById("dashTotalSlots").textContent = String(totalSlots);
    document.getElementById("dashAvailableSlots").textContent = String(availableCount);
    document.getElementById("dashOccupiedSlots").textContent = String(occupiedCount);
    document.getElementById("dashTotalBookings").textContent = String(state.bookings.length);
    document.getElementById("dashActiveBookingsMeta").textContent = `${activeCount} active reservation${activeCount === 1 ? "" : "s"}`;

    const circumference = 339.292;
    document.getElementById("occupancyRing").style.strokeDashoffset = (circumference - (pct / 100) * circumference).toFixed(2);
    document.getElementById("donutPercent").textContent = `${pct}%`;

    const occBadge = document.getElementById("occupancyBadge");
    occBadge.textContent = `${pct}% Occupied`;
    occBadge.className = `status-pill ${pct >= 80 ? "status-running" : pct >= 40 ? "status-upcoming" : "status-completed"}`;

    const zoneAFree = ALL_SLOTS.filter((s) => s.zone === "Zone A" && !occupiedSet.has(s.id)).length;
    const zoneBFree = ALL_SLOTS.filter((s) => s.zone === "Zone B" && !occupiedSet.has(s.id)).length;

    document.getElementById("zoneACountText").textContent = `${zoneAFree} / 10 Free`;
    document.getElementById("zoneBCountText").textContent = `${zoneBFree} / 10 Free`;
    document.getElementById("zoneAProgress").style.width = `${(zoneAFree / 10) * 100}%`;
    document.getElementById("zoneBProgress").style.width = `${(zoneBFree / 10) * 100}%`;
    document.getElementById("vizAvailCount").textContent = String(availableCount);
    document.getElementById("vizBookedCount").textContent = String(occupiedCount);

    updateDashboardSelectionBar();

    const tbody = document.getElementById("recentBookingsBody");
    const empty = document.getElementById("recentBookingsEmpty");
    if (state.bookings.length === 0) {
      tbody.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");
    tbody.innerHTML = state.bookings
      .slice(0, 5)
      .map(
        (b) => `
        <tr>
          <td><span class="mono-id">${escapeHTML(b.id)}</span></td>
          <td><span class="cell-main">${escapeHTML(b.customerName)}</span></td>
          <td><span class="cell-main">${escapeHTML(b.vehicleNumber)}</span><span class="cell-sub">${escapeHTML(b.vehicleType)}</span></td>
          <td><strong>${escapeHTML(b.slotId)}</strong></td>
          <td><span class="cell-main">${escapeHTML(formatArrival(b.date, b.entryTime))}</span><span class="cell-sub">${escapeHTML(getBookingDurationDisplay(b))}</span></td>
          <td><strong>&#8377;${escapeHTML(b.totalFee)}</strong></td>
          <td><span class="status-pill ${getStatusPillClass(b.status)}">${escapeHTML(b.status)}</span></td>
        </tr>
      `
      )
      .join("");
  }

  function renderMyBookings() {
    if (!state.currentUser) return;

    const tbody = document.getElementById("myBookingsBody");
    const empty = document.getElementById("myBookingsEmpty");
    const query = document.getElementById("myBookingsSearch").value.trim().toLowerCase();
    const filter = document.getElementById("myBookingsFilter").value;

    const userEmail = state.currentUser.email.toLowerCase();
    const userBookings = state.bookings.filter(
      (b) => (b.userEmail || "").toLowerCase() === userEmail
    );

    const filtered = userBookings.filter((b) => {
      const matchesFilter =
        filter === "All" ||
        (filter === "Active" ? ACTIVE_STATUSES.has(b.status) : b.status === filter);
      const matchesQuery =
        !query ||
        b.id.toLowerCase().includes(query) ||
        b.customerName.toLowerCase().includes(query) ||
        b.vehicleNumber.toLowerCase().includes(query) ||
        b.slotId.toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");
    tbody.innerHTML = filtered
      .map((b) => {
        const canCancel = ACTIVE_STATUSES.has(b.status);
        const actionHtml = canCancel
          ? `<button type="button" class="btn btn-outline btn-xs cancel-booking-btn" data-booking-id="${escapeHTML(b.id)}">Cancel booking</button>`
          : `<span class="cell-sub">${escapeHTML(b.status)}</span>`;

        return `
          <tr>
            <td><span class="mono-id">${escapeHTML(b.id)}</span></td>
            <td><span class="cell-main">${escapeHTML(b.customerName)}</span>${b.customerPhone ? `<span class="cell-sub">${escapeHTML(b.customerPhone)}</span>` : ""}</td>
            <td>${escapeHTML(b.vehicleNumber)}</td>
            <td>${escapeHTML(b.vehicleType)}</td>
            <td><strong>${escapeHTML(b.slotId)}</strong></td>
            <td><span class="cell-main">${escapeHTML(formatArrival(b.date, b.entryTime))}</span><span class="cell-sub">${escapeHTML(getBookingDurationDisplay(b))}</span></td>
            <td><strong>&#8377;${escapeHTML(b.totalFee)}</strong></td>
            <td><span class="status-pill ${getStatusPillClass(b.status)}">${escapeHTML(b.status)}</span></td>
            <td>${actionHtml}</td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".cancel-booking-btn").forEach((btn) => {
      btn.addEventListener("click", () => promptCancelBooking(btn.dataset.bookingId));
    });
  }

  function renderAdminCharts() {
    const validBookings = state.bookings.filter((b) => b.status !== "Cancelled");

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const days = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const dateStr = getDateStringWithOffset(offset);
      const dObj = new Date(`${dateStr}T00:00:00`);
      const label = `${dayNames[dObj.getDay()]} ${dObj.getDate()}`;
      const amount = validBookings
        .filter((b) => b.date === dateStr)
        .reduce((sum, b) => sum + Number(b.totalFee || 0), 0);
      days.push({ dateStr, label, amount });
    }

    const maxRevenue = Math.max(...days.map((d) => d.amount), 1);
    document.getElementById("revenue7DaysChart").innerHTML = days
      .map((d) => {
        const heightPct = d.amount > 0 ? Math.max(12, Math.round((d.amount / maxRevenue) * 100)) : 0;
        return `
          <div class="bar-col">
            <span class="bar-amount">${d.amount > 0 ? `&#8377;${d.amount}` : ""}</span>
            <div class="bar-track">
              <div class="bar-fill ${d.amount === 0 ? "zero" : ""}" style="height: ${heightPct}%"></div>
            </div>
            <span class="bar-day">${escapeHTML(d.label)}</span>
          </div>
        `;
      })
      .join("");

    const carRevenue = validBookings
      .filter((b) => b.vehicleType === "Car")
      .reduce((sum, b) => sum + Number(b.totalFee || 0), 0);
    const bikeRevenue = validBookings
      .filter((b) => b.vehicleType === "Bike")
      .reduce((sum, b) => sum + Number(b.totalFee || 0), 0);
    const maxVeh = Math.max(carRevenue, bikeRevenue, 1);

    document.getElementById("vehicleRevenueBars").innerHTML = [
      { label: "Car", amount: carRevenue },
      { label: "Bike", amount: bikeRevenue }
    ]
      .map((item) => {
        const widthPct = item.amount > 0 ? Math.max(6, Math.round((item.amount / maxVeh) * 100)) : 0;
        return `
          <div class="vehicle-bar-row">
            <span>${escapeHTML(item.label)}</span>
            <div class="vehicle-bar-track">
              <div class="vehicle-bar-fill" style="width: ${widthPct}%"></div>
            </div>
            <span class="vehicle-bar-val">&#8377;${item.amount}</span>
          </div>
        `;
      })
      .join("");
  }

  function renderAdminDashboard() {
    if (!state.adminAuthenticated) return;

    const today = getTodayDateString();
    const validBookings = state.bookings.filter((b) => b.status !== "Cancelled");
    const bookedRevenue = validBookings.reduce((sum, b) => sum + Number(b.totalFee || 0), 0);
    const todayRevenue = validBookings
      .filter((b) => b.date === today)
      .reduce((sum, b) => sum + Number(b.totalFee || 0), 0);

    const activeCount = state.bookings.filter((b) => ACTIVE_STATUSES.has(b.status)).length;
    const completedCount = state.bookings.filter((b) => b.status === "Completed").length;
    const cancelledCount = state.bookings.filter((b) => b.status === "Cancelled").length;

    const occupiedCount = getOccupiedSlotSet().size;
    const availableCount = ALL_SLOTS.length - occupiedCount;

    document.getElementById("adminRevenue").textContent = `₹${bookedRevenue}`;
    document.getElementById("adminTodayRevenue").textContent = `₹${todayRevenue}`;
    document.getElementById("adminActiveBookings").textContent = String(activeCount);
    document.getElementById("adminOccupiedSlots").textContent = String(occupiedCount);
    document.getElementById("adminAvailableSlots").textContent = String(availableCount);
    document.getElementById("adminCompletedBookings").textContent = String(completedCount);
    document.getElementById("adminCancelledBookings").textContent = String(cancelledCount);
    document.getElementById("adminTotalBookings").textContent = String(state.bookings.length);

    const lockBtn = document.getElementById("adminLockBtn");
    const lockBanner = document.getElementById("adminLockBanner");
    lockBtn.textContent = state.adminLocked ? "Unlock" : "Lock";
    lockBanner.classList.toggle("hidden", !state.adminLocked);
    document.getElementById("loadSampleDataBtn").disabled = state.adminLocked;
    document.getElementById("resetAllDataBtn").disabled = state.adminLocked;

    renderAdminCharts();

    const query = document.getElementById("adminSearchInput").value.trim().toLowerCase();
    const statusFilter = document.getElementById("adminStatusFilter").value;

    const filtered = state.bookings.filter((b) => {
      const matchesStatus = statusFilter === "All" || b.status === statusFilter;
      const matchesQuery =
        !query ||
        b.id.toLowerCase().includes(query) ||
        b.vehicleNumber.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });

    document.getElementById("adminBookingsCountBadge").textContent = String(filtered.length);

    const tbody = document.getElementById("adminBookingsBody");
    const empty = document.getElementById("adminBookingsEmpty");

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");
    tbody.innerHTML = filtered
      .map((b) => {
        const isActive = ACTIVE_STATUSES.has(b.status);
        const disabledAttr = state.adminLocked ? "disabled" : "";
        const actionsHtml = isActive
          ? `
            <div class="action-group">
              <button type="button" class="btn btn-outline btn-xs admin-cancel-btn" data-booking-id="${escapeHTML(b.id)}" ${disabledAttr}>Cancel booking</button>
              <button type="button" class="btn btn-outline btn-xs admin-complete-btn" data-booking-id="${escapeHTML(b.id)}" ${disabledAttr}>Mark done</button>
              <button type="button" class="btn btn-outline btn-xs btn-outline-danger admin-delete-btn" data-booking-id="${escapeHTML(b.id)}" ${disabledAttr}>Delete</button>
            </div>
          `
          : `
            <div class="action-group">
              <button type="button" class="btn btn-outline btn-xs btn-outline-danger admin-delete-btn" data-booking-id="${escapeHTML(b.id)}" ${disabledAttr}>Delete</button>
            </div>
          `;

        return `
          <tr>
            <td>
              <span class="mono-id">${escapeHTML(b.id)}</span>
              ${b.isSample ? '<br><span class="sample-badge">SAMPLE</span>' : ""}
            </td>
            <td>
              <span class="cell-main">${escapeHTML(b.customerName)}</span>
              ${b.customerPhone ? `<span class="cell-sub">${escapeHTML(b.customerPhone)}</span>` : ""}
            </td>
            <td>
              <span class="cell-main">${escapeHTML(b.vehicleNumber)}</span>
              <span class="cell-sub">${escapeHTML(b.vehicleType)}</span>
            </td>
            <td><strong>${escapeHTML(b.slotId)}</strong></td>
            <td>
              <span class="cell-main">${escapeHTML(formatArrival(b.date, b.entryTime))}</span>
              <span class="cell-sub">${escapeHTML(getBookingDurationDisplay(b))}</span>
            </td>
            <td><strong>&#8377;${escapeHTML(b.totalFee)}</strong></td>
            <td><span class="status-pill ${getStatusPillClass(b.status)}">${escapeHTML(b.status)}</span></td>
            <td>${actionsHtml}</td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".admin-cancel-btn").forEach((btn) => {
      btn.addEventListener("click", () => promptCancelBooking(btn.dataset.bookingId));
    });
    tbody.querySelectorAll(".admin-complete-btn").forEach((btn) => {
      btn.addEventListener("click", () => completeBookingById(btn.dataset.bookingId));
    });
    tbody.querySelectorAll(".admin-delete-btn").forEach((btn) => {
      btn.addEventListener("click", () => promptDeleteBooking(btn.dataset.bookingId));
    });
  }

  function renderContactMessages() {
    const box = document.getElementById("contactMessagesList");
    const list = document.getElementById("contactMessagesItems");

    if (state.contactMessages.length === 0) {
      box.classList.add("hidden");
      list.innerHTML = "";
      return;
    }

    box.classList.remove("hidden");
    list.innerHTML = state.contactMessages
      .slice(0, 3)
      .map(
        (m) => `
        <li>
          <strong>${escapeHTML(m.name)}</strong> (${escapeHTML(m.email)}) &mdash; ${escapeHTML(m.message)}
        </li>
      `
      )
      .join("");
  }

  function renderApp() {
    renderAuthGatesAndNavbar();
    renderDashboard();
    renderAllSlotMaps();
    renderMyBookings();
    renderAdminDashboard();
    renderContactMessages();
    updateFeeCalculation();
    updateStandaloneCalculator();
  }

  // -------------------- BOOKING & ADMIN MUTATION ACTIONS --------------------

  function showFormError(errorBox, msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove("hidden");
    showToast(msg, "error");
  }

  function handleBookingSubmit(event) {
    event.preventDefault();
    if (!state.currentUser) {
      openUserAuthModal("login");
      return showToast("Please sign in to book a parking bay.", "error");
    }

    const errorBox = document.getElementById("bookingFormError");
    errorBox.classList.add("hidden");
    errorBox.textContent = "";

    const customerName = document.getElementById("customerName").value.trim();
    const customerPhone = document.getElementById("customerPhone").value.trim();
    const vehicleNumber = document.getElementById("vehicleNumber").value.trim().toUpperCase();
    const vehicleEl = document.querySelector('input[name="vehicleType"]:checked');
    const vehicleType = vehicleEl ? vehicleEl.value : "Car";
    const parkingDate = document.getElementById("parkingDate").value;
    const entryTime = document.getElementById("entryTime").value;
    const unit = document.getElementById("durationUnit").value;
    const rawDuration = parseInt(document.getElementById("parkingDuration").value, 10);
    const slotId = document.getElementById("slotSelect").value;

    if (customerName.length < 2) {
      return showFormError(errorBox, "Please enter a valid customer name (at least 2 characters).");
    }
    if (!/^[A-Z0-9 -]{4,20}$/.test(vehicleNumber)) {
      return showFormError(errorBox, "Please enter a valid vehicle number (e.g., KA 01 MN 4821).");
    }
    if (!parkingDate) {
      return showFormError(errorBox, "Please select a parking date.");
    }
    if (parkingDate < getTodayDateString()) {
      return showFormError(errorBox, "Parking date cannot be in the past.");
    }
    if (!entryTime) {
      return showFormError(errorBox, "Please select an entry time.");
    }
    if (unit === "minutes" && (Number.isNaN(rawDuration) || rawDuration < 1 || rawDuration > 59)) {
      return showFormError(errorBox, "Minutes duration must be between 1 and 59 minutes.");
    }
    if (unit === "hours" && (Number.isNaN(rawDuration) || rawDuration < 1 || rawDuration > 24)) {
      return showFormError(errorBox, "Hours duration must be between 1 and 24 hours.");
    }
    if (!slotId) {
      return showFormError(errorBox, "Please select an available parking bay.");
    }
    if (getOccupiedSlotSet().has(slotId)) {
      renderApp();
      return showFormError(errorBox, `Bay ${slotId} is already booked! Please select another green bay.`);
    }

    const { ratePerHour, totalMinutes, label, totalFee } = calculateParkingCharge(
      vehicleType,
      unit,
      rawDuration
    );
    const zone = slotId.startsWith("A") ? "Zone A" : "Zone B";
    const nowTime = getCurrentTimeString();
    const status = parkingDate === getTodayDateString() && entryTime <= nowTime ? "Running" : "Upcoming";

    const newBooking = {
      id: generateUniqueBookingId(),
      userEmail: state.currentUser.email,
      customerName,
      customerPhone,
      vehicleNumber,
      vehicleType,
      slotId,
      zone,
      date: parkingDate,
      entryTime,
      durationUnit: unit,
      duration: unit === "week" ? 168 : rawDuration,
      durationMinutes: totalMinutes,
      durationLabel: label,
      ratePerHour,
      totalFee,
      status,
      isSample: false,
      createdAt: new Date().toISOString()
    };

    state.bookings.unshift(newBooking);
    state.selectedSlotId = null;
    saveBookingsToStorage();

    document.getElementById("bookingForm").reset();
    document.getElementById("durationUnit").value = "hours";
    document.getElementById("parkingDuration").value = "2";
    configureDurationInputForUnit(
      document.getElementById("durationUnit"),
      document.getElementById("parkingDuration")
    );
    syncBookingChips("hours", 2);
    setDefaultDateAndTime();
    prefillBookingCustomerFromUser();

    renderApp();
    showToast(`Booking ${newBooking.id} confirmed for bay ${newBooking.slotId}!`, "success");
    openReceiptModal(newBooking);
  }

  function promptCancelBooking(bookingId) {
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking || !ACTIVE_STATUSES.has(booking.status)) return;

    openConfirmModal({
      title: "Cancel Parking Booking?",
      message: `Cancel booking ${booking.id} (${booking.vehicleNumber})? Bay ${booking.slotId} will become Available again.`,
      confirmText: "Yes, Cancel Booking",
      onConfirm: () => {
        booking.status = "Cancelled";
        saveBookingsToStorage();
        renderApp();
        showToast(`Booking ${booking.id} cancelled. Bay ${booking.slotId} is now Available.`, "success");
      }
    });
  }

  function completeBookingById(bookingId) {
    if (state.adminLocked) return;
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking || !ACTIVE_STATUSES.has(booking.status)) return;

    booking.status = "Completed";
    saveBookingsToStorage();
    renderApp();
    showToast(`Booking ${booking.id} marked Completed. Bay ${booking.slotId} is now Available.`, "success");
  }

  function promptDeleteBooking(bookingId) {
    if (state.adminLocked) return;
    const booking = state.bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    openConfirmModal({
      title: "Delete Booking Record?",
      message: `Permanently delete ${booking.id} (${booking.vehicleNumber}) from LocalStorage?`,
      confirmText: "Delete Record",
      onConfirm: () => {
        state.bookings = state.bookings.filter((b) => b.id !== bookingId);
        saveBookingsToStorage();
        renderApp();
        showToast(`Booking ${bookingId} deleted.`, "info");
      }
    });
  }

  function exportBookingsToCSV() {
    if (state.bookings.length === 0) {
      showToast("No booking records available to export.", "error");
      return;
    }

    const headers = [
      "Booking ID",
      "User Email",
      "Customer Name",
      "Phone",
      "Vehicle Number",
      "Vehicle Type",
      "Bay",
      "Zone",
      "Date",
      "Entry Time",
      "Duration",
      "Rate (INR/hr)",
      "Total Fee (INR)",
      "Status"
    ];

    const rows = state.bookings.map((b) =>
      [
        b.id,
        b.userEmail || "",
        b.customerName,
        b.customerPhone || "",
        b.vehicleNumber,
        b.vehicleType,
        b.slotId,
        b.zone,
        b.date,
        b.entryTime,
        getBookingDurationDisplay(b),
        b.ratePerHour,
        b.totalFee,
        b.status
      ]
        .map(escapeCSV)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smartpark-bookings-${getTodayDateString()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(`Exported ${state.bookings.length} booking(s) to CSV.`, "success");
  }

  function handleContactSubmit(event) {
    event.preventDefault();
    const errorBox = document.getElementById("contactFormError");
    errorBox.classList.add("hidden");
    errorBox.textContent = "";

    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const message = document.getElementById("contactMessage").value.trim();

    if (name.length < 2) return showFormError(errorBox, "Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showFormError(errorBox, "Please enter a valid email address.");
    if (message.length < 5) return showFormError(errorBox, "Please enter a message of at least 5 characters.");

    state.contactMessages.unshift({ name, email, message, createdAt: new Date().toISOString() });
    saveMessagesToStorage();
    document.getElementById("contactForm").reset();
    renderContactMessages();
    showToast("Message saved locally for demonstration.", "success");
  }

  // -------------------- INITIALIZATION & EVENTS --------------------

  function setDefaultDateAndTime() {
    const today = getTodayDateString();
    const dateInput = document.getElementById("parkingDate");
    dateInput.min = today;
    dateInput.value = today;
    document.getElementById("entryTime").value = getCurrentTimeString();
  }

  function syncBookingChips(unit, value) {
    document.querySelectorAll(".chip-btn[data-unit]").forEach((chip) => {
      const match = chip.dataset.unit === unit && Number(chip.dataset.duration) === Number(value);
      chip.classList.toggle("active", match);
    });
  }

  function syncCalcChips(unit, value) {
    document.querySelectorAll(".calc-chip-btn").forEach((chip) => {
      const match = chip.dataset.calcUnit === unit && Number(chip.dataset.calcHours) === Number(value);
      chip.classList.toggle("active", match);
    });
  }

  function bindEvents() {
    // Navigation
    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.page));
    });
    document.querySelectorAll("[data-go]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.go));
    });
    document.querySelector('[data-nav="dashboard"]').addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo("dashboard");
    });

    document.getElementById("menuToggleBtn").addEventListener("click", () => {
      const drawer = document.getElementById("mobileNavDrawer");
      const hidden = drawer.classList.toggle("hidden");
      document.getElementById("menuToggleBtn").setAttribute("aria-expanded", String(!hidden));
    });

    document.getElementById("headerQuickBookBtn").addEventListener("click", () => navigateTo("booking"));
    document.getElementById("dashQuickBookBtn").addEventListener("click", () => navigateTo("booking"));
    document.getElementById("dashProceedBookBtn").addEventListener("click", () => navigateTo("booking"));

    // User Auth Modal & Gate Buttons
    document.getElementById("openUserAuthBtn").addEventListener("click", () => openUserAuthModal("login"));
    document.getElementById("closeUserAuthBtn").addEventListener("click", closeUserAuthModal);
    document.getElementById("tabUserLogin").addEventListener("click", () => switchAuthTab("login"));
    document.getElementById("tabUserRegister").addEventListener("click", () => switchAuthTab("register"));
    document.getElementById("userLoginForm").addEventListener("submit", handleUserLoginSubmit);
    document.getElementById("userRegisterForm").addEventListener("submit", handleUserRegisterSubmit);
    document.getElementById("fillDemoUserBtn").addEventListener("click", () => {
      document.getElementById("loginEmail").value = DEMO_USER.email;
      document.getElementById("loginPassword").value = DEMO_USER.password;
    });

    document.getElementById("gateOpenLoginBtn").addEventListener("click", () => openUserAuthModal("login"));
    document.getElementById("gateOpenRegisterBtn").addEventListener("click", () => openUserAuthModal("register"));
    document.getElementById("gateQuickDemoUserBtn").addEventListener("click", signInDemoUserQuick);

    document.getElementById("myBookingsLoginBtn").addEventListener("click", () => openUserAuthModal("login"));
    document.getElementById("myBookingsDemoUserBtn").addEventListener("click", signInDemoUserQuick);

    document.getElementById("navLogoutBtn").addEventListener("click", handleUserLogout);
    document.getElementById("bookingSwitchUserBtn").addEventListener("click", handleUserLogout);

    // Admin Auth
    document.getElementById("adminLoginForm").addEventListener("submit", handleAdminLoginSubmit);
    document.getElementById("fillDemoAdminBtn").addEventListener("click", () => {
      document.getElementById("adminUsername").value = DEMO_ADMIN.username;
      document.getElementById("adminPassword").value = DEMO_ADMIN.password;
    });
    document.getElementById("adminLogoutBtn").addEventListener("click", handleAdminLogout);

    // Booking Form & Flexible Duration (1 min to 24 h & 1 week)
    document.getElementById("bookingForm").addEventListener("submit", handleBookingSubmit);
    document.getElementById("resetBookingFormBtn").addEventListener("click", () => {
      state.selectedSlotId = null;
      document.getElementById("bookingFormError").classList.add("hidden");
      setTimeout(() => {
        document.getElementById("durationUnit").value = "hours";
        document.getElementById("parkingDuration").value = "2";
        configureDurationInputForUnit(
          document.getElementById("durationUnit"),
          document.getElementById("parkingDuration")
        );
        syncBookingChips("hours", 2);
        setDefaultDateAndTime();
        prefillBookingCustomerFromUser();
        renderApp();
      }, 0);
    });

    document.querySelectorAll('input[name="vehicleType"]').forEach((r) => {
      r.addEventListener("change", updateFeeCalculation);
    });

    const durUnitSelect = document.getElementById("durationUnit");
    const durInput = document.getElementById("parkingDuration");

    durUnitSelect.addEventListener("change", () => {
      configureDurationInputForUnit(durUnitSelect, durInput);
      syncBookingChips(durUnitSelect.value, durInput.value);
      updateFeeCalculation();
    });

    durInput.addEventListener("input", () => {
      syncBookingChips(durUnitSelect.value, durInput.value);
      updateFeeCalculation();
    });

    document.querySelectorAll(".chip-btn[data-unit]").forEach((chip) => {
      chip.addEventListener("click", () => {
        durUnitSelect.value = chip.dataset.unit;
        durInput.value = chip.dataset.duration;
        configureDurationInputForUnit(durUnitSelect, durInput);
        syncBookingChips(chip.dataset.unit, chip.dataset.duration);
        updateFeeCalculation();
      });
    });

    document.getElementById("slotSelect").addEventListener("change", (e) => {
      const chosen = e.target.value || null;
      if (chosen && getOccupiedSlotSet().has(chosen)) {
        showToast(`Bay ${chosen} is already occupied.`, "error");
        e.target.value = "";
        state.selectedSlotId = null;
      } else {
        state.selectedSlotId = chosen;
      }
      renderAllSlotMaps();
      updateDashboardSelectionBar();
      updateFeeCalculation();
    });

    // Standalone Fee Calculator
    document.querySelectorAll('input[name="calcVehicleType"]').forEach((r) => {
      r.addEventListener("change", updateStandaloneCalculator);
    });

    const calcUnitSelect = document.getElementById("calcDurationUnit");
    const calcDurInput = document.getElementById("calcDuration");

    calcUnitSelect.addEventListener("change", () => {
      configureDurationInputForUnit(calcUnitSelect, calcDurInput);
      syncCalcChips(calcUnitSelect.value, calcDurInput.value);
      updateStandaloneCalculator();
    });

    calcDurInput.addEventListener("input", () => {
      syncCalcChips(calcUnitSelect.value, calcDurInput.value);
      updateStandaloneCalculator();
    });

    document.querySelectorAll(".calc-chip-btn").forEach((chip) => {
      chip.addEventListener("click", () => {
        calcUnitSelect.value = chip.dataset.calcUnit;
        calcDurInput.value = chip.dataset.calcHours;
        configureDurationInputForUnit(calcUnitSelect, calcDurInput);
        syncCalcChips(chip.dataset.calcUnit, chip.dataset.calcHours);
        updateStandaloneCalculator();
      });
    });

    document.getElementById("calcProceedBtn").addEventListener("click", () => {
      const chosenType = document.querySelector('input[name="calcVehicleType"]:checked').value;
      const targetRadio = document.querySelector(`input[name="vehicleType"][value="${chosenType}"]`);
      if (targetRadio) targetRadio.checked = true;

      durUnitSelect.value = calcUnitSelect.value;
      durInput.value = calcDurInput.value;
      configureDurationInputForUnit(durUnitSelect, durInput);
      syncBookingChips(durUnitSelect.value, durInput.value);
      updateFeeCalculation();
      navigateTo("booking");
    });

    // My Bookings Filters
    document.getElementById("myBookingsSearch").addEventListener("input", renderMyBookings);
    document.getElementById("myBookingsFilter").addEventListener("change", renderMyBookings);

    // Admin Controls
    document.getElementById("adminSearchInput").addEventListener("input", renderAdminDashboard);
    document.getElementById("adminStatusFilter").addEventListener("change", renderAdminDashboard);
    document.getElementById("adminClearFiltersBtn").addEventListener("click", () => {
      document.getElementById("adminSearchInput").value = "";
      document.getElementById("adminStatusFilter").value = "All";
      renderAdminDashboard();
    });

    document.getElementById("exportCsvBtn").addEventListener("click", exportBookingsToCSV);
    document.getElementById("loadSampleDataBtn").addEventListener("click", () => {
      if (state.adminLocked) return;
      state.bookings = createSampleBookings();
      state.selectedSlotId = null;
      saveBookingsToStorage();
      renderApp();
      showToast("Sample demo bookings restored.", "success");
    });

    document.getElementById("resetAllDataBtn").addEventListener("click", () => {
      if (state.adminLocked) return;
      openConfirmModal({
        title: "Clear All Bookings?",
        message: "This clears all bookings from LocalStorage and makes all 20 bays Available.",
        confirmText: "Clear All Data",
        onConfirm: () => {
          state.bookings = [];
          state.selectedSlotId = null;
          saveBookingsToStorage();
          renderApp();
          showToast("All booking records cleared.", "info");
        }
      });
    });

    document.getElementById("adminLockBtn").addEventListener("click", () => {
      state.adminLocked = !state.adminLocked;
      renderAdminDashboard();
      showToast(state.adminLocked ? "Demo Admin locked (read-only mode)." : "Demo Admin unlocked.", "info");
    });
    document.getElementById("adminUnlockBtn").addEventListener("click", () => {
      state.adminLocked = false;
      renderAdminDashboard();
      showToast("Demo Admin unlocked.", "info");
    });

    // Contact Form & Modals
    document.getElementById("contactForm").addEventListener("submit", handleContactSubmit);
    document.getElementById("receiptCloseBtn").addEventListener("click", closeReceiptModal);
    document.getElementById("receiptViewBookingsBtn").addEventListener("click", () => {
      closeReceiptModal();
      navigateTo("my-bookings");
    });
    document.getElementById("confirmCancelBtn").addEventListener("click", closeConfirmModal);
    document.getElementById("confirmProceedBtn").addEventListener("click", () => {
      const cb = state.confirmCallback;
      closeConfirmModal();
      if (typeof cb === "function") cb();
    });
  }

  // Boot
  document.addEventListener("DOMContentLoaded", () => {
    loadStateFromStorage();
    setDefaultDateAndTime();
    configureDurationInputForUnit(
      document.getElementById("durationUnit"),
      document.getElementById("parkingDuration")
    );
    configureDurationInputForUnit(
      document.getElementById("calcDurationUnit"),
      document.getElementById("calcDuration")
    );
    prefillBookingCustomerFromUser();
    renderTariffReferenceTable();
    bindEvents();
    renderApp();
  });
})();
