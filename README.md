# Dhrona — PBL Portal

A streamlined, role-based **Project-Based Learning (PBL)** management workspace built for college students, faculty mentors, and coordinators. Dhrona replaces scattered WhatsApp groups and missing Drive links with one structured, phase-driven portal.

---

## Features

### Role-Based Access Control
- **Students:** Register once with verified academic details (Course, Year, Section, Class Roll No, Student ID, University Roll No), create or join teams, and track phase-wise submissions.
- **Faculty:** Dedicated faculty registration with coordinator approval flow before access is enabled.
- **Admin / Coordinator:** Manage faculty approvals, monitor subjects, and oversee the complete PBL lifecycle.

### Structured Phase Workflow
- **Phase 01:** Proposal & Mentor Mapping
- **Phase 02:** Mid-Evaluation Check
- **Phase 03:** Final Report & Viva
- Subject-specific PBL control with strict **team-joining locks** after Phase 1 to prevent late roster changes.

### Profile & Media
- Client-side compressed **circular avatar uploads** for fast, lightweight profile management.
- Persistent academic profile details reused across PBL cycles.

### Thoughtful UI/UX
- **Editorial Theme:** Oxford Navy (`#0F1E36`), Warm Ivory (`#F6F5F1`), and Muted Bronze (`#A47148`) palette layered over a subtle architectural hairline grid.
- **Interactive Accents:** Crisp `orangered` primary buttons with smooth hover-invert transitions, tactile card lifts, and tabular monospace typography for roll numbers and codes.
- **Custom Branding:** Minimalist golden recurve bow **Dhrona** logo (`BrandLogo.jsx`) tailored for desktop views while keeping mobile screens clean and distraction-free.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, Vite |
| **Styling** | Tailwind CSS v4 |
| **Backend & Auth** | Firebase Authentication, Cloud Firestore |
| **Notifications** | React Hot Toast |
| **Typography** | Plus Jakarta Sans, DM Sans, IBM Plex Mono |
| **Deployment** | Vercel |

---

## Project Structure

```text
src/
├── components/
│   ├── BrandLogo.jsx        # Custom golden bow SVG branding
│   ├── LightParticles.jsx   # Subtle ambient background effect
│   └── ProfileCard.jsx      # User profile & compressed avatar upload
├── firebase/
│   └── config.js            # Firebase Auth & Firestore setup
├── pages/
│   ├── Login.jsx            # Role-based Auth (Student / Faculty)
│   ├── StudentDashboard.jsx # Team management & phase tracking
│   ├── FacultyDashboard.jsx # PBL initiation & team evaluation
│   └── AdminDashboard.jsx   # Coordinator controls & approvals
└── index.css                # Editorial theme & micro-interactions
```

---

## Local Setup

1. **Clone the repository**
   ```bash
   git clone [https://github.com/](https://github.com/)<your-username>/dhrona-pbl.git
   cd dhrona-pbl
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env` file in the root directory and add your Firebase credentials:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```

4. **Run the development server**
   ```bash
   npm run dev
   ```

5. **Build for production**
   ```bash
   npm run build
   ```

---

## Deployment Notes (Vercel + Firebase)

- Add all `VITE_FIREBASE_*` keys inside **Vercel Project Settings -> Environment Variables**.
- Add your deployed Vercel URL and custom domain under **Firebase Console -> Authentication -> Settings -> Authorized domains**.
- Publish your Firestore security rules to enforce role locking (`role: "student"` on signup) and post-Phase 1 team update restrictions.

---

## Security Highlights

- Client signups are strictly locked to `role: "student"` at account creation to prevent privilege escalation; faculty access requires explicit admin approval.
- Firebase credentials are isolated via `.env` and excluded from version control using `.gitignore`.

---

Built for the **Department of Computer Science & Engineering** — Academic Session 2026–27.
