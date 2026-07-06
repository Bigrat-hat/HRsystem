import sqlite3
import os
import sys
import random
import bcrypt
from datetime import datetime, timedelta

# Ensure parent directory is in path to import db module
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from db import init_db, hash_password, get_db_connection, DB_PATH

FIRST_NAMES = [
    "James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda",
    "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Kimberly", "Paul", "Emily", "Andrew", "Donna", "Joshua", "Michelle"
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
    "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson"
]

DEPARTMENTS = [
    "Engineering", "HR", "Marketing", "Sales", "Finance", "Product", "Design", "Support"
]

def drop_tables():
    print("Dropping existing database tables...")
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cursor.fetchall()
    for table in tables:
        table_name = table[0]
        if table_name != "sqlite_sequence":
            cursor.execute(f"DROP TABLE IF EXISTS {table_name}")
    conn.commit()
    conn.close()
    print("Tables dropped.")

def generate_mock_data():
    print("Starting mock data generation...")
    pw_hash = hash_password("admin123")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Generate Users
    users_list = []
    
    # Super Admin (Aditya Sharma)
    users_list.append({
        "first_name": "Aditya",
        "last_name": "Sharma",
        "email": "superadmin@hrflow.com",
        "password_hash": pw_hash,
        "role": "Super Admin",
        "department": "Management",
        "manager_id": None,
        "join_date": "2024-01-15",
        "salary": 150000.0
    })
    
    # HR Admins (2)
    users_list.append({
        "first_name": "Sarah",
        "last_name": "Connor",
        "email": "hradmin@hrflow.com",
        "password_hash": pw_hash,
        "role": "HR Admin",
        "department": "HR",
        "manager_id": None,
        "join_date": "2024-03-10",
        "salary": 95000.0
    })
    
    users_list.append({
        "first_name": "Michael",
        "last_name": "Scott",
        "email": "m.scott@hrflow.com",
        "password_hash": pw_hash,
        "role": "HR Admin",
        "department": "HR",
        "manager_id": None,
        "join_date": "2024-06-01",
        "salary": 90000.0
    })
    
    # Managers (8, one for each department)
    managers_data = [
        ("John", "Doe", "manager@hrflow.com", "Engineering", 125000.0),
        ("Alice", "Johnson", "alice.j@hrflow.com", "Marketing", 110000.0),
        ("Robert", "Chen", "robert.c@hrflow.com", "Sales", 115000.0),
        ("Emily", "Davis", "emily.d@hrflow.com", "Finance", 120000.0),
        ("David", "Kim", "david.k@hrflow.com", "Product", 130000.0),
        ("Jessica", "Miller", "jessica.m@hrflow.com", "Design", 105000.0),
        ("Thomas", "Wilson", "thomas.w@hrflow.com", "Support", 95000.0),
        ("Lisa", "Anderson", "lisa.a@hrflow.com", "HR", 100000.0)
    ]
    
    for first, last, email, dept, sal in managers_data:
        users_list.append({
            "first_name": first,
            "last_name": last,
            "email": email,
            "password_hash": pw_hash,
            "role": "Manager",
            "department": dept,
            "manager_id": None,
            "join_date": "2024-08-20",
            "salary": sal
        })

    # Employees (40)
    # The first employee is Jane Smith (the default user)
    users_list.append({
        "first_name": "Jane",
        "last_name": "Smith",
        "email": "employee@hrflow.com",
        "password_hash": pw_hash,
        "role": "Employee",
        "department": "Engineering",
        "manager_id": None, # Will be set to John Doe's ID
        "join_date": "2025-01-10",
        "salary": 75000.0
    })
    
    used_emails = set([u["email"] for u in users_list])
    
    for i in range(39):
        first = random.choice(FIRST_NAMES)
        last = random.choice(LAST_NAMES)
        email = f"{first.lower()}.{last.lower()}@hrflow.com"
        # Handle duplicates
        suffix = 1
        while email in used_emails:
            email = f"{first.lower()}.{last.lower()}{suffix}@hrflow.com"
            suffix += 1
        used_emails.add(email)
        
        dept = random.choice(DEPARTMENTS)
        
        # Salary ranges
        if dept == "Engineering":
            sal = round(random.uniform(70000, 110000), -2)
        elif dept in ["Product", "Finance"]:
            sal = round(random.uniform(65000, 95000), -2)
        elif dept in ["HR", "Marketing", "Sales", "Design"]:
            sal = round(random.uniform(55000, 85000), -2)
        else: # Support
            sal = round(random.uniform(45000, 65000), -2)
            
        # Join date spread over last 18 months
        days_ago = random.randint(30, 540)
        j_date = (datetime.now() - timedelta(days=days_ago)).strftime("%Y-%m-%d")
        
        users_list.append({
            "first_name": first,
            "last_name": last,
            "email": email,
            "password_hash": pw_hash,
            "role": "Employee",
            "department": dept,
            "manager_id": None, # Will map after managers are inserted
            "join_date": j_date,
            "salary": sal
        })
        
    # Insert users and capture IDs
    inserted_users = []
    for u in users_list:
        cursor.execute("""
        INSERT INTO users (first_name, last_name, email, password_hash, role, department, manager_id, join_date, salary)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (u["first_name"], u["last_name"], u["email"], u["password_hash"], u["role"], u["department"], u["manager_id"], u["join_date"], u["salary"]))
        u_id = cursor.lastrowid
        u["id"] = u_id
        inserted_users.append(u)
        
    print(f"Generated {len(inserted_users)} user accounts.")
    
    # Update manager IDs for Employee roles
    # Build department to manager_id lookup
    dept_managers = {}
    for u in inserted_users:
        if u["role"] == "Manager":
            dept_managers[u["department"]] = u["id"]
            
    # Also set default employee's manager (John Doe)
    john_doe_id = dept_managers["Engineering"]
    
    for u in inserted_users:
        if u["role"] == "Employee":
            m_id = dept_managers.get(u["department"], john_doe_id)
            cursor.execute("UPDATE users SET manager_id = ? WHERE id = ?", (m_id, u["id"]))
            u["manager_id"] = m_id
            
    conn.commit()
    print("Manager-subordinate mappings updated.")
    
    # 2. Seed Leave Balances
    print("Initializing leave balances...")
    leave_types = [("sick", 10), ("casual", 15), ("paid", 20), ("unpaid", 30)]
    for u in inserted_users:
        if u["role"] != "Super Admin":
            for lt, allot in leave_types:
                cursor.execute("""
                INSERT INTO leave_balance (employee_id, leave_type, total_allotted, used, remaining)
                VALUES (?, ?, ?, 0, ?)
                """, (u["id"], lt, allot, allot))
    conn.commit()
    
    # Helper to deduct leave balances
    def deduct_leave(emp_id, lt, days):
        cursor.execute("SELECT used, remaining FROM leave_balance WHERE employee_id = ? AND leave_type = ?", (emp_id, lt))
        row = cursor.fetchone()
        if row:
            used = row["used"] + days
            rem = max(0, row["remaining"] - days)
            cursor.execute("UPDATE leave_balance SET used = ?, remaining = ? WHERE employee_id = ? AND leave_type = ?", (used, rem, emp_id, lt))

    # 3. Seed Leave Requests (last 90 days)
    print("Generating leave requests...")
    reasons = [
        "Family vacation planning", "Medical checkup and recovery", "Moving to a new apartment",
        "Personal chores and emergency", "Dental procedure", "Attending sister's wedding",
        "Rest and relaxation", "Slight fever and headache", "Car repair appointment"
    ]
    
    eligible_users = [u for u in inserted_users if u["role"] != "Super Admin"]
    managers = [u for u in inserted_users if u["role"] == "Manager"]
    hr_admins = [u for u in inserted_users if u["role"] == "HR Admin"]
    approvers = managers + hr_admins
    
    num_leaves = 45
    for _ in range(num_leaves):
        emp = random.choice(eligible_users)
        lt = random.choice(["sick", "casual", "paid", "unpaid"])
        reason = random.choice(reasons)
        
        # Request date within past 90 days
        req_days_ago = random.randint(5, 90)
        start_dt = datetime.now() - timedelta(days=req_days_ago)
        duration = random.randint(1, 4)
        end_dt = start_dt + timedelta(days=duration - 1)
        
        # Decide status
        status = random.choices(["Approved", "Rejected", "Pending"], weights=[0.80, 0.15, 0.05])[0]
        
        approver = random.choice(approvers)
        approved_by = approver["id"] if status != "Pending" else None
        
        cursor.execute("""
        INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, reason, status, approved_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (emp["id"], lt, start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"), reason, status, approved_by))
        
        if status == "Approved":
            deduct_leave(emp["id"], lt, duration)
            
    conn.commit()
    print(f"Generated {num_leaves} leave requests.")

    # 4. Seed Historical Attendance (past 30 days)
    print("Generating historical attendance logs...")
    # Generate calendar of past 30 days, weekdays only
    past_days = []
    for d in range(1, 35):
        day_date = datetime.now() - timedelta(days=d)
        if day_date.weekday() < 5: # Monday to Friday
            past_days.append(day_date)
            
    attendance_count = 0
    for day_date in past_days:
        date_str = day_date.strftime("%Y-%m-%d")
        
        # Get employees who have already joined by this date
        active_on_day = [
            u for u in eligible_users 
            if datetime.strptime(u["join_date"], "%Y-%m-%d") <= day_date
        ]
        
        for emp in active_on_day:
            # Determine daily status
            # Present: 85%, Late: 8%, Leave: 5%, Absent: 2%
            status_choice = random.choices(["Present", "Late", "Leave", "Absent"], weights=[0.85, 0.08, 0.05, 0.02])[0]
            
            if status_choice in ["Present", "Late"]:
                if status_choice == "Present":
                    # Check in 8:30 AM - 9:59 AM
                    h = random.randint(8, 9)
                    m = random.randint(30, 59) if h == 8 else random.randint(0, 59)
                else: # Late
                    # Check in 10:01 AM - 10:59 AM
                    h = 10
                    m = random.randint(1, 59)
                    
                s = random.randint(0, 59)
                check_in = f"{h:02d}:{m:02d}:{s:02d}"
                
                # Check out 5:00 PM - 6:59 PM (17:00 - 18:59)
                h_out = random.randint(17, 18)
                m_out = random.randint(0, 59)
                s_out = random.randint(0, 59)
                check_out = f"{h_out:02d}:{m_out:02d}:{s_out:02d}"
                
                # Hours worked
                ci_dt = datetime.strptime(check_in, "%H:%M:%S")
                co_dt = datetime.strptime(check_out, "%H:%M:%S")
                td = co_dt - ci_dt
                hours = round(td.total_seconds() / 3600.0, 2)
                
                cursor.execute("""
                INSERT INTO attendance (employee_id, date, check_in, check_out, total_hours, status)
                VALUES (?, ?, ?, ?, ?, ?)
                """, (emp["id"], date_str, check_in, check_out, hours, status_choice))
                
            elif status_choice == "Leave":
                cursor.execute("""
                INSERT INTO attendance (employee_id, date, check_in, check_out, total_hours, status)
                VALUES (?, ?, None, None, 0.0, 'Leave')
                """, (emp["id"], date_str))
                
            else: # Absent
                cursor.execute("""
                INSERT INTO attendance (employee_id, date, check_in, check_out, total_hours, status)
                VALUES (?, ?, None, None, 0.0, 'Absent')
                """, (emp["id"], date_str))
                
            attendance_count += 1
            
    conn.commit()
    print(f"Generated {attendance_count} attendance records across past 30 days.")

    # 5. Seed Payroll History (Last 3 Months: April, May, June 2026)
    print("Generating historical payroll runs...")
    months = ["2026-04", "2026-05", "2026-06"]
    payroll_count = 0
    for month in months:
        # Check active users on this payroll month (using 28th of the month)
        payroll_date_str = f"{month}-28"
        payroll_dt = datetime.strptime(payroll_date_str, "%Y-%m-%d")
        
        active_for_payroll = [
            u for u in eligible_users
            if datetime.strptime(u["join_date"], "%Y-%m-%d") <= payroll_dt
        ]
        
        for emp in active_for_payroll:
            base_sal = round(emp["salary"] / 12.0, 2)
            
            # Randomized bonus/deductions
            bonus = 0.0
            if random.random() < 0.25: # 25% get bonus
                bonus = round(random.uniform(100, 800), -1)
                
            deductions = 0.0
            if random.random() < 0.35: # 35% get deductions (benefits, tax adjustments)
                deductions = round(random.uniform(50, 300), -1)
                
            net_pay = round(base_sal + bonus - deductions, 2)
            gen_on = f"{payroll_date_str} 17:30:00"
            
            cursor.execute("""
            INSERT INTO payroll (employee_id, month, base_salary, deductions, bonus, net_pay, generated_on)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (emp["id"], month, base_sal, deductions, bonus, net_pay, gen_on))
            payroll_count += 1
            
    conn.commit()
    print(f"Generated {payroll_count} payroll sheets.")

    # 6. Seed Onboarding Checklists
    print("Generating onboarding pipelines...")
    onboarding_tasks = ["Submit ID Proof", "Sign Offer Letter", "Complete IT Setup", "Complete HR Orientation"]
    for emp in eligible_users:
        join_dt = datetime.strptime(emp["join_date"], "%Y-%m-%d")
        # If joined more than 60 days ago, all completed
        # If joined recently, some pending
        days_active = (datetime.now() - join_dt).days
        
        for idx, task in enumerate(onboarding_tasks):
            if days_active > 60 or random.random() < 0.75:
                status = "Completed"
                comp_on = (join_dt + timedelta(days=idx*2)).strftime("%Y-%m-%d %H:%M:%S")
            else:
                status = "Pending"
                comp_on = None
                
            cursor.execute("""
            INSERT INTO onboarding (employee_id, task_name, status, completed_on)
            VALUES (?, ?, ?, ?)
            """, (emp["id"], task, status, comp_on))
            
            # If completed and signed offer letter or ID proof, seed mock document
            if status == "Completed" and task in ["Submit ID Proof", "Sign Offer Letter"]:
                doc_type = "ID Proof" if task == "Submit ID Proof" else "Offer Letter"
                f_name = f"doc_{emp['id']}_{doc_type.lower().replace(' ', '_')}.pdf"
                f_path = f"uploads/{f_name}"
                cursor.execute("""
                INSERT INTO documents (employee_id, doc_type, file_path, uploaded_on)
                VALUES (?, ?, ?, ?)
                """, (emp["id"], doc_type, f_path, comp_on))
                
    conn.commit()
    print("Onboarding tasks and files generated.")

    # 7. Audit Logs
    print("Generating random audit logs...")
    log_actions = [
        ("Check-in", "Attendance check-in success"),
        ("Check-out", "Attendance check-out success"),
        ("Apply Leave", "Leave request submitted"),
        ("Respond Leave", "Leave request approved"),
        ("Run Payroll", "Monthly payroll generated successfully"),
        ("Create Profile", "New employee profile created"),
        ("Document Upload", "Onboarding document uploaded")
    ]
    
    for l in range(120):
        emp = random.choice(inserted_users)
        action, desc = random.choice(log_actions)
        days_ago = random.randint(1, 30)
        timestamp = (datetime.now() - timedelta(days=days_ago, hours=random.randint(1, 23))).strftime("%Y-%m-%d %H:%M:%S")
        
        cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
        """, (emp["id"], action, desc, timestamp))
        
    conn.commit()
    
    # 8. Notifications
    print("Generating default notification logs...")
    for _ in range(40):
        emp = random.choice(eligible_users)
        days_ago = random.randint(1, 5)
        created_at = (datetime.now() - timedelta(days=days_ago, hours=random.randint(1, 23))).strftime("%Y-%m-%d %H:%M:%S")
        message = "Your check-in for today was marked successfully." if random.random() < 0.7 else "Leave request status updated."
        read_val = random.choice([0, 1])
        cursor.execute("""
        INSERT INTO notifications (user_id, message, read_status, created_at)
        VALUES (?, ?, ?, ?)
        """, (emp["id"], message, read_val, created_at))
        
    conn.commit()
    conn.close()
    print("Mock data seeded successfully!")

if __name__ == "__main__":
    drop_tables()
    init_db()
    generate_mock_data()
