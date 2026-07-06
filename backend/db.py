import sqlite3
import os
import bcrypt
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "hrflow.db")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # Create tables
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL, -- Super Admin, HR Admin, Manager, Employee
        department TEXT,
        manager_id INTEGER,
        join_date TEXT,
        salary REAL,
        FOREIGN KEY (manager_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        check_in TEXT,
        check_out TEXT,
        total_hours REAL,
        status TEXT NOT NULL, -- Present, Absent, WFH, Leave, Late
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        timestamp TEXT NOT NULL,
        status TEXT NOT NULL, -- active, idle, offline
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS leave_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        leave_type TEXT NOT NULL, -- sick, casual, paid, unpaid
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        reason TEXT,
        status TEXT NOT NULL, -- Pending, Approved, Rejected
        approved_by INTEGER,
        FOREIGN KEY (employee_id) REFERENCES users (id),
        FOREIGN KEY (approved_by) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS leave_balance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        leave_type TEXT NOT NULL,
        total_allotted INTEGER NOT NULL,
        used INTEGER DEFAULT 0,
        remaining INTEGER NOT NULL,
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS payroll (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        month TEXT NOT NULL, -- YYYY-MM
        base_salary REAL NOT NULL,
        deductions REAL DEFAULT 0,
        bonus REAL DEFAULT 0,
        net_pay REAL NOT NULL,
        generated_on TEXT NOT NULL,
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS onboarding (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        task_name TEXT NOT NULL,
        status TEXT NOT NULL, -- Pending, Completed
        completed_on TEXT,
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL,
        doc_type TEXT NOT NULL, -- Offer Letter, ID Proof, Tax Form
        file_path TEXT NOT NULL,
        uploaded_on TEXT NOT NULL,
        FOREIGN KEY (employee_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        message TEXT NOT NULL,
        read_status INTEGER DEFAULT 0, -- 0 for Unread, 1 for Read
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )
    """)

    conn.commit()
    conn.close()

def seed_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    # Check if we already seeded users
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] > 0:
        conn.close()
        return

    print("Seeding database...")

    # Default passwords are 'admin123'
    pw_hash = hash_password("admin123")
    join_date = datetime.now().strftime("%Y-%m-%d")

    # Insert Users
    users_to_seed = [
        # Super Admin
        ("Aditya", "Sharma", "superadmin@hrflow.com", pw_hash, "Super Admin", "Management", None, join_date, 150000.0),
        # HR Admin
        ("Sarah", "Connor", "hradmin@hrflow.com", pw_hash, "HR Admin", "HR", None, join_date, 95000.0),
        # Manager
        ("John", "Doe", "manager@hrflow.com", pw_hash, "Manager", "Engineering", None, join_date, 120000.0),
        # Employee
        ("Jane", "Smith", "employee@hrflow.com", pw_hash, "Employee", "Engineering", 3, join_date, 75000.0) # Manager ID is 3
    ]

    for first_name, last_name, email, pw, role, dept, m_id, j_date, salary in users_to_seed:
        cursor.execute("""
        INSERT INTO users (first_name, last_name, email, password_hash, role, department, manager_id, join_date, salary)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (first_name, last_name, email, pw, role, dept, m_id, j_date, salary))

    conn.commit()

    # Retrieve user ids for balance setup
    cursor.execute("SELECT id, role FROM users")
    users = cursor.fetchall()
    
    # Initialize leave balances for HR Admin, Manager, and Employee
    for u in users:
        u_id = u["id"]
        role = u["role"]
        if role != "Super Admin":
            for leave_type, allotted in [("sick", 10), ("casual", 15), ("paid", 20), ("unpaid", 30)]:
                cursor.execute("""
                INSERT INTO leave_balance (employee_id, leave_type, total_allotted, used, remaining)
                VALUES (?, ?, ?, 0, ?)
                """, (u_id, leave_type, allotted, allotted))

    conn.commit()
    conn.close()
    print("Database seeded successfully.")

if __name__ == "__main__":
    init_db()
    seed_db()
