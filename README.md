# HRFlow - Full-Stack HR Management System

HRFlow is a state-of-the-art HR Management System featuring high-fidelity dashboard views mapped precisely to the ClearIQ HR Dashboard designs.

## Core Features
1. **Unified Secure Login**: Automatic role detection and redirection after logging in with a personalized greeting ("Hello, [First Name]!").
2. **Attendance Tracker**: Check-in / check-out with automatic late check-in detection (alerts sent if check-in occurs after 10:00 AM).
3. **Live Status Availability (WebSockets)**: Live active/idle/offline status feed of team members using `psutil` CPU monitoring and Windows `ctypes` keyboard/mouse activity detection.
4. **Leave Management**: Double-booking validation, type selector, and automatic balance deduction upon manager approval.
5. **Onboarding Pipeline**: Progress check lists, electronic signing of offer letters, and file uploader strictly constrained to PDF, JPG, and PNG formats.
6. **Payroll Engine**: Automatic net pay calculator and PDF payslip builder using `ReportLab`, distributed via email log tracking.

---

## Tech Stack
* **Backend**: FastAPI, SQLite (`hrflow.db`), WebSockets, ReportLab PDF, psutil
* **Frontend**: React (Vite), React Router, Lucide Icons, Custom Animated SVGs

---

## Default Login Credentials (for testing)

| Role | Username | Password |
|---|---|---|
| **Super Admin** | `superadmin@hrflow.com` | `admin123` |
| **HR Admin** | `hradmin@hrflow.com` | `admin123` |
| **Manager** | `manager@hrflow.com` | `admin123` |
| **Employee** | `employee@hrflow.com` | `admin123` |

---

## Getting Started

### Prerequisites
Make sure you have Node.js (v16+) and Python (v3.8+) installed.

### Run the App

#### Step 1: Start the Backend Server
Launch the backend using:
```bash
./start_backend.sh
```
Or on Windows:
```cmd
start_backend.bat
```
This runs the FastAPI server at [http://localhost:8000](http://localhost:8000) and initializes/seeds the database automatically.

#### Step 2: Start the Frontend Portal
Launch the frontend using:
```bash
./start_frontend.sh
```
Or on Windows:
```cmd
start_frontend.bat
```
This runs the Vite server at [http://localhost:3000](http://localhost:3000). Open this address in your web browser.
