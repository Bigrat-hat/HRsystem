import sqlite3
import os
import sys
import random
from datetime import datetime, timedelta

# Ensure parent directory is in path to import db module
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from db import get_db_connection, hash_password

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

def add_20_employees():
    print("Connecting to database...")
    conn = get_db_connection()
    cursor = conn.cursor()

    # Find a manager
    cursor.execute("SELECT id FROM users WHERE role = 'Manager' LIMIT 1")
    manager_row = cursor.fetchone()
    if manager_row:
        manager_id = manager_row["id"]
        print(f"Found existing manager ID: {manager_id}")
    else:
        # Fallback if no manager is found
        manager_id = 3
        print(f"No manager found in DB. Falling back to manager ID: {manager_id}")

    # Get existing emails to avoid duplicates
    cursor.execute("SELECT email FROM users")
    used_emails = set([row["email"] for row in cursor.fetchall()])

    pw_hash = hash_password("admin123")
    
    new_employees = []
    print("Generating 20 random employees...")
    for i in range(20):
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
        
        # Salary ranges based on department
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
        
        new_employees.append({
            "first_name": first,
            "last_name": last,
            "email": email,
            "password_hash": pw_hash,
            "role": "Employee",
            "department": dept,
            "manager_id": manager_id,
            "join_date": j_date,
            "salary": sal
        })

    # Insert employees
    inserted_employees = []
    for emp in new_employees:
        cursor.execute("""
        INSERT INTO users (first_name, last_name, email, password_hash, role, department, manager_id, join_date, salary)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (emp["first_name"], emp["last_name"], emp["email"], emp["password_hash"], emp["role"], emp["department"], emp["manager_id"], emp["join_date"], emp["salary"]))
        emp_id = cursor.lastrowid
        emp["id"] = emp_id
        inserted_employees.append(emp)
        print(f"Added {emp['first_name']} {emp['last_name']} ({emp['email']}) - Dept: {emp['department']}, ID: {emp_id}")

    # Seed leave balances
    print("Seeding leave balances...")
    leave_types = [("sick", 10), ("casual", 15), ("paid", 20), ("unpaid", 30)]
    for emp in inserted_employees:
        for lt, allot in leave_types:
            cursor.execute("""
            INSERT INTO leave_balance (employee_id, leave_type, total_allotted, used, remaining)
            VALUES (?, ?, ?, 0, ?)
            """, (emp["id"], lt, allot, allot))
    
    conn.commit()

    # Helper to deduct leave balances
    def deduct_leave(emp_id, lt, days):
        cursor.execute("SELECT used, remaining FROM leave_balance WHERE employee_id = ? AND leave_type = ?", (emp_id, lt))
        row = cursor.fetchone()
        if row:
            used = row["used"] + days
            rem = max(0, row["remaining"] - days)
            cursor.execute("UPDATE leave_balance SET used = ?, remaining = ? WHERE employee_id = ? AND leave_type = ?", (used, rem, emp_id, lt))

    # Seed leave requests
    print("Generating leave requests...")
    reasons = [
        "Family vacation planning", "Medical checkup and recovery", "Moving to a new apartment",
        "Personal chores and emergency", "Dental procedure", "Attending sister's wedding",
        "Rest and relaxation", "Slight fever and headache", "Car repair appointment"
    ]
    
    for emp in inserted_employees:
        # Generate 1-2 leave requests per employee
        num_leaves = random.randint(1, 2)
        for _ in range(num_leaves):
            lt = random.choice(["sick", "casual", "paid", "unpaid"])
            reason = random.choice(reasons)
            
            # Request date within past 90 days and after join date
            join_dt = datetime.strptime(emp["join_date"], "%Y-%m-%d")
            max_days_ago = min(90, (datetime.now() - join_dt).days - 5)
            if max_days_ago <= 5:
                continue
                
            req_days_ago = random.randint(5, max_days_ago)
            start_dt = datetime.now() - timedelta(days=req_days_ago)
            duration = random.randint(1, 3)
            end_dt = start_dt + timedelta(days=duration - 1)
            
            status = random.choices(["Approved", "Rejected", "Pending"], weights=[0.80, 0.15, 0.05])[0]
            approved_by = manager_id if status != "Pending" else None
            
            cursor.execute("""
            INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, reason, status, approved_by)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (emp["id"], lt, start_dt.strftime("%Y-%m-%d"), end_dt.strftime("%Y-%m-%d"), reason, status, approved_by))
            
            if status == "Approved":
                deduct_leave(emp["id"], lt, duration)
                
    conn.commit()

    # Seed attendance logs (past 30 days)
    print("Generating attendance logs...")
    past_days = []
    for d in range(1, 35):
        day_date = datetime.now() - timedelta(days=d)
        if day_date.weekday() < 5: # Weekdays only
            past_days.append(day_date)
            
    attendance_count = 0
    for day_date in past_days:
        date_str = day_date.strftime("%Y-%m-%d")
        
        for emp in inserted_employees:
            # Only if employee had already joined by this date
            if datetime.strptime(emp["join_date"], "%Y-%m-%d") <= day_date:
                status_choice = random.choices(["Present", "Late", "Leave", "Absent"], weights=[0.85, 0.08, 0.05, 0.02])[0]
                
                if status_choice in ["Present", "Late"]:
                    if status_choice == "Present":
                        h = random.randint(8, 9)
                        m = random.randint(30, 59) if h == 8 else random.randint(0, 59)
                    else: # Late
                        h = 10
                        m = random.randint(1, 59)
                        
                    s = random.randint(0, 59)
                    check_in = f"{h:02d}:{m:02d}:{s:02d}"
                    
                    h_out = random.randint(17, 18)
                    m_out = random.randint(0, 59)
                    s_out = random.randint(0, 59)
                    check_out = f"{h_out:02d}:{m_out:02d}:{s_out:02d}"
                    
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
                    VALUES (?, ?, NULL, NULL, 0.0, 'Leave')
                    """, (emp["id"], date_str))
                    
                else: # Absent
                    cursor.execute("""
                    INSERT INTO attendance (employee_id, date, check_in, check_out, total_hours, status)
                    VALUES (?, ?, NULL, NULL, 0.0, 'Absent')
                    """, (emp["id"], date_str))
                    
                attendance_count += 1
                
    conn.commit()
    print(f"Generated {attendance_count} attendance records.")

    # Seed payroll history (last 3 months: April, May, June 2026)
    print("Generating payroll sheets...")
    months = ["2026-04", "2026-05", "2026-06"]
    payroll_count = 0
    for month in months:
        payroll_date_str = f"{month}-28"
        payroll_dt = datetime.strptime(payroll_date_str, "%Y-%m-%d")
        
        for emp in inserted_employees:
            if datetime.strptime(emp["join_date"], "%Y-%m-%d") <= payroll_dt:
                base_sal = round(emp["salary"] / 12.0, 2)
                
                # Bonus & deductions
                bonus = 0.0
                if random.random() < 0.25:
                    bonus = round(random.uniform(100, 800), -1)
                    
                deductions = 0.0
                if random.random() < 0.35:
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

    # Seed onboarding checklists
    print("Generating onboarding pipelines...")
    onboarding_tasks = ["Submit ID Proof", "Sign Offer Letter", "Complete IT Setup", "Complete HR Orientation"]
    for emp in inserted_employees:
        join_dt = datetime.strptime(emp["join_date"], "%Y-%m-%d")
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
            
            if status == "Completed" and task in ["Submit ID Proof", "Sign Offer Letter"]:
                doc_type = "ID Proof" if task == "Submit ID Proof" else "Offer Letter"
                f_name = f"doc_{emp['id']}_{doc_type.lower().replace(' ', '_')}.pdf"
                f_path = f"uploads/{f_name}"
                cursor.execute("""
                INSERT INTO documents (employee_id, doc_type, file_path, uploaded_on)
                VALUES (?, ?, ?, ?)
                """, (emp["id"], doc_type, f_path, comp_on))
                
    conn.commit()

    # Seed audit logs
    print("Generating audit logs...")
    log_actions = [
        ("Check-in", "Attendance check-in success"),
        ("Check-out", "Attendance check-out success"),
        ("Apply Leave", "Leave request submitted"),
        ("Respond Leave", "Leave request approved"),
        ("Run Payroll", "Monthly payroll generated successfully"),
        ("Create Profile", "New employee profile created"),
        ("Document Upload", "Onboarding document uploaded")
    ]
    for _ in range(60):
        emp = random.choice(inserted_employees)
        action, desc = random.choice(log_actions)
        days_ago = random.randint(1, 30)
        timestamp = (datetime.now() - timedelta(days=days_ago, hours=random.randint(1, 23))).strftime("%Y-%m-%d %H:%M:%S")
        
        cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
        """, (emp["id"], action, desc, timestamp))
        
    conn.commit()

    # Seed notifications
    print("Generating notification logs...")
    for _ in range(30):
        emp = random.choice(inserted_employees)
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
    print("Finished adding 20 employees and their mock data successfully!")

if __name__ == "__main__":
    add_20_employees()
