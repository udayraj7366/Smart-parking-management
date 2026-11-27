# SmartPark – Smart Parking Management System

**SmartPark** is a modern, responsive web-based Smart Parking Management System developed as a **B.Tech Computer Science Engineering (CSE)** group project. Built with HTML5, CSS3, and Vanilla JavaScript, it provides an intuitive dark-mode SaaS dashboard to monitor parking availability, reserve slots across multiple zones, calculate hourly fees automatically, manage bookings, and oversee operations via an Admin Panel.

---

## 1. Project Introduction

Finding and managing parking spaces in busy campuses, malls, and commercial hubs is often slow and error-prone when done manually. **SmartPark** streamlines this experience into a single-page web application with instant slot visualization, automated fee calculation, double-booking prevention, and persistent browser storage using `localStorage`.

---

## 2. Problem Statement

Traditional parking facilities frequently face:
- Lack of real-time visibility into which parking zones or slots are free.
- Conflicts and accidental double booking caused by manual logbooks.
- Calculation errors in hourly parking charges across different vehicle categories.
- Difficulty searching historical records, tracking cancellations, or exporting reports.

---

## 3. Project Objectives

1. **Interactive Slot Visualization:** Display 20 parking slots divided into **Zone A (`A1–A10`)** and **Zone B (`B1–B10`)** with clear color-coded statuses (**Available**, **Booked**, **Selected**).
2. **Error-Free Slot Reservation:** Prevent double booking of occupied slots and generate unique Booking IDs (`SP-XXXXXX`).
3. **Automated Tariff Calculation:** Automatically compute parking fees (**Car: ₹20/hour**, **Bike: ₹10/hour**) based on vehicle type and duration.
4. **Booking Lifecycle Management:** Allow users to view all reservations and cancel active bookings, immediately making the assigned slot available again.
5. **Admin Oversight & Reporting:** Provide a demo Admin Dashboard with occupancy metrics, estimated revenue, search/filter controls, and one-click CSV export.

---

## 4. Key Features

- **Modern Dark Charcoal & Amber SaaS UI:** Clean top navigation bar, dark slate cards, amber accents, crisp status pills, and mobile navigation drawer.
- **Dashboard Overview:**
  - KPI cards for Total Slots, Available Slots, Occupied Slots, and Total Bookings.
  - Occupancy donut gauge and Zone A / Zone B availability progress bars.
  - Interactive 20-slot live map (`A1–A10`, `B1–B10`) with quick booking selection.
  - Recent bookings summary table.
- **Book a Slot & Fee Calculator (with User Auth & Flexible Durations):**
  - **User Register & Login (Demo Auth):** Customers must register or log in (`user@smartpark.demo` / `user123`) before booking slots or viewing personal bookings.
  - **1 Minute to 24 Hours & 1 Week Durations:** Supports minute-based slots (`1–59 min`, pro-rata with ₹1 minimum), hourly slots (`1–24 hrs`), and `1 Week (7 days / 168 hrs)` passes.
  - Bidirectional sync between the visual slot selector map and the slot dropdown.
  - Dedicated **Fee Calculator** page with Car (`₹20/hr`) & Bike (`₹10/hr`) tariff breakdown and one-click transfer to booking.
- **My Bookings Page:**
  - User-scoped searchable and filterable booking list showing Booking ID, customer, vehicle, bay, arrival, duration, fee, and status (`Upcoming`, `Running`, `Completed`, `Cancelled`).
  - Self-service cancellation with confirmation dialog and instant slot release.
- **Admin Panel (Demo Login & Analytics):**
  - **Demo Admin Login:** Protected behind a clearly labeled frontend demo login (`admin` / `admin123`), plus a Demo Lock toggle and Logout control.
  - KPI cards for **Booked Revenue**, **Today**, **Active**, **Completed**, and **Cancelled**.
  - **Revenue, Last 7 Days** vertical bar chart and **Revenue by Vehicle** (Car vs. Bike) progress breakdown.
  - Search by Booking ID or Vehicle Number, filter by status, **Cancel booking**, **Mark done**, **Delete**, **Export CSV**, **Reset sample data**, and **Clear all** controls.
- **About & Contact Page:**
  - Project overview, objectives, tech stack, team member profiles, and an interactive feedback form.
- **Security & Robustness:**
  - Escapes all user-entered text before rendering into HTML (`escapeHTML`) and CSV (`escapeCSV`).
  - Handles empty states cleanly across all tables.

---

## 5. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Structure** | HTML5 (Semantic Markup) |
| **Styling** | CSS3 (Custom Properties, Flexbox, CSS Grid, Glassmorphism) |
| **Logic** | Vanilla JavaScript (ES6+) |
| **Persistence** | Browser `localStorage` |
| **Icons & Graphics** | Inline SVG Icons & SVG Donut Chart |

---

## 6. Folder Structure

```text
SmartPark_Project/
├── index.html          # Main application layout and page views
├── css/
│   └── style.css       # Dark SaaS theme, responsive layout, glassmorphism styles
├── js/
│   └── script.js       # Slot rendering, booking engine, validation, CSV & LocalStorage
└── README.md           # Project documentation and deployment guide
```

---

## 7. Installation & How to Run the Project

No build tools, package managers, or paid APIs are required.

### Option A: Open Directly in Browser
1. Download or clone the `SmartPark_Project` folder.
2. Double-click `index.html` to open it in Google Chrome, Microsoft Edge, or Firefox.

### Option B: Run in Visual Studio Code (Recommended)
1. Open **VS Code**.
2. Click **File → Open Folder...** and select `SmartPark_Project`.
3. Install the **Live Server** extension (by Ritwick Dey) if not already installed.
4. Right-click `index.html` and select **Open with Live Server** (or click **Go Live** in the bottom-right status bar).
5. Your browser will open `http://127.0.0.1:5500/index.html`.

---

## 8. How to Upload to GitHub

1. Create a new repository on [GitHub](https://github.com) named `smartpark-parking-system`.
2. Open a terminal inside the `SmartPark_Project` folder and run:

```bash
git init
git add .
git commit -m "Initial commit: SmartPark Smart Parking Management System"
git branch -M main
git remote add origin https://github.com/<your-username>/smartpark-parking-system.git
git push -u origin main
```

---

## 9. How to Deploy on Vercel

### Option A: Vercel Dashboard (via GitHub)
1. Go to [vercel.com](https://vercel.com) and sign in with your GitHub account.
2. Click **Add New... → Project**.
3. Import your `smartpark-parking-system` GitHub repository.
4. Leave Framework Preset as **Other** (static site) and Root Directory as `./` (or `SmartPark_Project` if pushed inside a parent repo).
5. Click **Deploy**. Vercel will publish your live HTTPS URL in seconds.

### Option B: Vercel CLI
```bash
npm install -g vercel
cd SmartPark_Project
vercel
```

---

## 10. Project Limitations

- **Frontend-Only Persistence:** Data is stored in the browser's `localStorage`, meaning bookings are local to the specific browser/device and are not shared across different users over a network.
- **No Real-Time Hardware Integration:** Slot availability is simulated in software rather than read from physical ultrasonic or camera-based IoT sensors.
- **Demo Admin Mode:** The Admin Panel does not enforce server-side authentication and is intended solely for demonstration.
- **Simulated Payments:** Fee calculation is displayed for estimation only; no live payment gateway is integrated.

---

## 11. Future Enhancements

- Connect to a Node.js / Express or Firebase backend database for multi-user synchronization.
- Integrate JWT-based role authentication for Customers and Administrators.
- Add QR code digital parking passes and printable PDF receipts.
- Integrate real-time IoT sensor feeds (ESP32 / MQTT) for automated slot detection.
- Support dynamic pricing, peak-hour tariffs, and UPI/card payment gateway integration.

---

## 12. Team Members & Responsibilities

| # | Name | Role & Responsibilities |
| :- | :--- | :--- |
| 1 | **Uday Raj** | **Project Leader and JavaScript Developer** — Application architecture, slot state engine, booking validation, LocalStorage persistence, and CSV export. |
| 2 | **Suraj Kumar Chaudhary** | **Frontend Developer** — Semantic HTML5 structure, responsive layout implementation, forms, and interactive data tables. |
| 3 | **Varsha Gangwar** | **UI/UX Designer** — Dark SaaS theme design, glassmorphism cards, color hierarchy, typography, and slot state indicators. |
| 4 | **Upsana Raj** | **Testing and Documentation** — End-to-end functional testing, edge-case verification, README documentation, and deployment guides. |

