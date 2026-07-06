from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr
import jwt
import bcrypt
from datetime import datetime, timedelta
import sqlite3
import os
import sys

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_db_connection
from utils import send_email_alert

router = APIRouter(prefix="/api/auth", tags=["auth"])

SECRET_KEY = "hrflow_secret_key_super_secure_12345"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 8

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    token: str
    token_type: str
    user: dict

class UserCreateRequest(BaseModel):
    first_name: str
    last_name: str
    email: str
    password: str = "admin123" # Default password if not specified
    role: str
    department: str = None
    manager_id: int = None
    salary: float = 0.0

class UserUpdateRequest(BaseModel):
    first_name: str
    last_name: str
    email: str
    role: str
    department: str = None
    manager_id: int = None
    salary: float = 0.0

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str = Depends(oauth2_scheme)) -> dict:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: int = payload.get("user_id")
        email: str = payload.get("email")
        role: str = payload.get("role")
        if user_id is None or email is None or role is None:
            raise credentials_exception
        return {"user_id": user_id, "email": email, "role": role}
    except jwt.PyJWTError:
        raise credentials_exception

def get_current_user_details(current_user: dict = Depends(verify_token)) -> dict:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT id, first_name, last_name, email, role, department, manager_id, join_date, salary 
        FROM users WHERE id = ?
    """, (current_user["user_id"],))
    user = cursor.fetchone()
    conn.close()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return dict(user)

def require_role(allowed_roles: list):
    def dependency(current_user: dict = Depends(verify_token)):
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user['role']}' is not authorized to perform this action"
            )
        return current_user
    return dependency

@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (payload.email,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user_dict = dict(user)
    pw_hash = user_dict["password_hash"].encode('utf-8')
    if not bcrypt.checkpw(payload.password.encode('utf-8'), pw_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Generate token
    token_data = {
        "user_id": user_dict["id"],
        "email": user_dict["email"],
        "role": user_dict["role"]
    }
    token = create_access_token(token_data)

    return {
        "token": token,
        "token_type": "bearer",
        "user": {
            "id": user_dict["id"],
            "first_name": user_dict["first_name"],
            "last_name": user_dict["last_name"],
            "email": user_dict["email"],
            "role": user_dict["role"],
            "department": user_dict["department"]
        }
    }

@router.get("/me")
def get_me(user: dict = Depends(get_current_user_details)):
    return user

# --- User Management Endpoints (Super Admin & HR Admin) ---

@router.get("/users")
def list_users(current_user: dict = Depends(get_current_user_details)):
    # Super Admin and HR Admin can see all users
    # Managers can see their team
    # Employees can only see themselves
    conn = get_db_connection()
    cursor = conn.cursor()

    if current_user["role"] in ["Super Admin", "HR Admin"]:
        cursor.execute("SELECT id, first_name, last_name, email, role, department, manager_id, join_date, salary FROM users")
        users = cursor.fetchall()
    elif current_user["role"] == "Manager":
        cursor.execute("SELECT id, first_name, last_name, email, role, department, manager_id, join_date, salary FROM users WHERE manager_id = ? OR id = ?", (current_user["id"], current_user["id"]))
        users = cursor.fetchall()
    else:
        cursor.execute("SELECT id, first_name, last_name, email, role, department, manager_id, join_date, salary FROM users WHERE id = ?", (current_user["id"],))
        users = cursor.fetchall()

    conn.close()
    return [dict(u) for u in users]

@router.post("/users")
def create_user(payload: UserCreateRequest, current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] not in ["Super Admin", "HR Admin"]:
        raise HTTPException(status_code=403, detail="Only Super Admin or HR Admin can create user profiles")

    salt = bcrypt.gensalt()
    pw_hash = bcrypt.hashpw(payload.password.encode('utf-8'), salt).decode('utf-8')
    join_date = datetime.now().strftime("%Y-%m-%d")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Check email duplicate
    cursor.execute("SELECT id FROM users WHERE email = ?", (payload.email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="A user with this email already exists")

    try:
        cursor.execute("""
            INSERT INTO users (first_name, last_name, email, password_hash, role, department, manager_id, join_date, salary)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (payload.first_name, payload.last_name, payload.email, pw_hash, payload.role, payload.department, payload.manager_id, join_date, payload.salary))
        new_user_id = cursor.lastrowid

        # Automatically generate leave balance for new employees
        if payload.role != "Super Admin":
            for leave_type, allotted in [("sick", 10), ("casual", 15), ("paid", 20), ("unpaid", 30)]:
                cursor.execute("""
                    INSERT INTO leave_balance (employee_id, leave_type, total_allotted, used, remaining)
                    VALUES (?, ?, ?, 0, ?)
                """, (new_user_id, leave_type, allotted, allotted))

        # Audit Log
        cursor.execute("""
            INSERT INTO audit_logs (user_id, action, target, timestamp)
            VALUES (?, ?, ?, ?)
        """, (current_user["id"], "Create User", f"User: {payload.email}, Role: {payload.role}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

        conn.commit()
    except sqlite3.Error as e:
        conn.close()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

    conn.close()

    # Send auto-welcome email with credentials
    send_email_alert(
        recipient_email=payload.email,
        subject="Welcome to HRFlow - Your Account Has Been Created",
        body=f"Dear {payload.first_name},\n\nWelcome to HRFlow! Your HR administrator has set up your account.\n\nHere are your login credentials:\nEmail: {payload.email}\nPassword: {payload.password}\n\nPlease login at localhost:3000 and change your password.\n\nBest regards,\nHR Team"
    )

    return {"message": "User profile created successfully", "user_id": new_user_id}

@router.put("/users/{user_id}")
def update_user(user_id: int, payload: UserUpdateRequest, current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] not in ["Super Admin", "HR Admin"]:
        raise HTTPException(status_code=403, detail="Only Super Admin or HR Admin can edit user profiles")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Verify user exists
    cursor.execute("SELECT id, role FROM users WHERE id = ?", (user_id,))
    target_user = cursor.fetchone()
    if not target_user:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")

    # Update columns
    cursor.execute("""
        UPDATE users
        SET first_name = ?, last_name = ?, email = ?, role = ?, department = ?, manager_id = ?, salary = ?
        WHERE id = ?
    """, (payload.first_name, payload.last_name, payload.email, payload.role, payload.department, payload.manager_id, payload.salary, user_id))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "Update User", f"User ID: {user_id}, Name: {payload.first_name} {payload.last_name}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()
    return {"message": "User profile updated successfully"}

@router.delete("/users/{user_id}")
def delete_user(user_id: int, current_user: dict = Depends(get_current_user_details)):
    # ONLY Super Admin can delete users
    if current_user["role"] != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can delete user accounts")

    if current_user["id"] == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Check if exists
    cursor.execute("SELECT email FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")

    email = row["email"]

    # Delete records linked to this user
    cursor.execute("DELETE FROM leave_balance WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM leave_requests WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM attendance WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM payroll WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM onboarding WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM documents WHERE employee_id = ?", (user_id,))
    cursor.execute("DELETE FROM users WHERE id = ?", (user_id,))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "Delete User", f"User email: {email}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()
    return {"message": f"User account {email} deleted successfully"}

# --- Audit Logs & System Settings (Super Admin & HR Admin) ---

@router.get("/audit-logs")
def get_audit_logs(current_user: dict = Depends(get_current_user_details)):
    # ONLY Super Admin can view audit logs
    if current_user["role"] != "Super Admin":
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT al.*, u.first_name, u.last_name, u.email, u.role
        FROM audit_logs al
        LEFT JOIN users u ON al.user_id = u.id
        ORDER BY al.timestamp DESC, al.id DESC
        LIMIT 100
    """)
    logs = cursor.fetchall()
    conn.close()
    return [dict(l) for l in logs]

@router.get("/settings")
def get_settings(current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] != "Super Admin":
        raise HTTPException(status_code=403, detail="Unauthorized")
    
    # Mock settings response
    return {
        "company_name": "HRFlow Systems Inc.",
        "allowed_wfh_days": 10,
        "payroll_cycle": "Monthly",
        "smtp_server": "smtp.hrflow.com",
        "smtp_port": 587,
        "jwt_expiry_hours": 8
    }
