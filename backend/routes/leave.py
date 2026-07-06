from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from datetime import datetime
import sqlite3
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_db_connection
from routes.auth import get_current_user_details

router = APIRouter(prefix="/api/leaves", tags=["leaves"])

class LeaveApplyRequest(BaseModel):
    leave_type: str # sick, casual, paid, unpaid
    start_date: str # YYYY-MM-DD
    end_date: str   # YYYY-MM-DD
    reason: str

class LeaveResponseRequest(BaseModel):
    request_id: int
    status: str # Approved, Rejected
    comment: str = ""

@router.get("/balance")
def get_leave_balance(current_user: dict = Depends(get_current_user_details)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM leave_balance WHERE employee_id = ?", (current_user["id"],))
    balances = cursor.fetchall()
    conn.close()
    return [dict(b) for b in balances]

@router.post("/apply")
def apply_leave(payload: LeaveApplyRequest, current_user: dict = Depends(get_current_user_details)):
    employee_id = current_user["id"]
    
    # Parse dates to validate
    try:
        start_dt = datetime.strptime(payload.start_date, "%Y-%m-%d")
        end_dt = datetime.strptime(payload.end_date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD")
        
    if start_dt > end_dt:
        raise HTTPException(status_code=400, detail="Start date must be before end date")

    # Calculate leave days
    leave_days = (end_dt - start_dt).days + 1

    conn = get_db_connection()
    cursor = conn.cursor()

    # 1. Block double booking: Check if employee already has a request overlapping these dates
    cursor.execute("""
        SELECT * FROM leave_requests 
        WHERE employee_id = ? 
        AND status IN ('Pending', 'Approved')
        AND (
            (start_date <= ? AND end_date >= ?) OR
            (start_date <= ? AND end_date >= ?) OR
            (start_date >= ? AND end_date <= ?)
        )
    """, (employee_id, payload.start_date, payload.start_date, payload.end_date, payload.end_date, payload.start_date, payload.end_date))
    
    overlapping = cursor.fetchone()
    if overlapping:
        conn.close()
        raise HTTPException(status_code=400, detail="You already have an active leave request overlapping these dates.")

    # 2. Check balance (if not unpaid)
    if payload.leave_type != "unpaid":
        cursor.execute("SELECT remaining FROM leave_balance WHERE employee_id = ? AND leave_type = ?", (employee_id, payload.leave_type))
        row = cursor.fetchone()
        if not row:
            conn.close()
            raise HTTPException(status_code=400, detail="Leave balance profile not found")
        
        remaining = row["remaining"]
        if remaining < leave_days:
            conn.close()
            raise HTTPException(status_code=400, detail=f"Insufficient leave balance. Requested {leave_days} days, remaining {remaining} days.")

    # Apply leave (status is Pending)
    cursor.execute("""
        INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, reason, status, approved_by)
        VALUES (?, ?, ?, ?, ?, 'Pending', NULL)
    """, (employee_id, payload.leave_type, payload.start_date, payload.end_date, payload.reason))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (employee_id, "Apply Leave", f"Type: {payload.leave_type}, Dates: {payload.start_date} to {payload.end_date}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()
    return {"message": "Leave application submitted successfully"}

@router.get("/requests")
def get_leave_requests(current_user: dict = Depends(get_current_user_details)):
    role = current_user["role"]
    conn = get_db_connection()
    cursor = conn.cursor()

    if role == "Super Admin" or role == "HR Admin":
        cursor.execute("""
            SELECT lr.*, u.first_name, u.last_name, u.email, u.role as user_role, u.department 
            FROM leave_requests lr
            JOIN users u ON lr.employee_id = u.id
            ORDER BY lr.id DESC
        """)
    elif role == "Manager":
        # Get requests for manager's team
        cursor.execute("""
            SELECT lr.*, u.first_name, u.last_name, u.email, u.role as user_role, u.department
            FROM leave_requests lr
            JOIN users u ON lr.employee_id = u.id
            WHERE u.manager_id = ? OR lr.employee_id = ?
            ORDER BY lr.id DESC
        """, (current_user["id"], current_user["id"]))
    else:
        # Employee sees their own requests
        cursor.execute("""
            SELECT lr.*, u.first_name, u.last_name, u.email, u.role as user_role, u.department
            FROM leave_requests lr
            JOIN users u ON lr.employee_id = u.id
            WHERE lr.employee_id = ?
            ORDER BY lr.id DESC
        """, (current_user["id"],))

    requests = cursor.fetchall()
    conn.close()
    return [dict(r) for r in requests]

@router.post("/respond")
def respond_leave(payload: LeaveResponseRequest, current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] not in ["Manager", "HR Admin", "Super Admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized to approve or reject leaves")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Find the request
    cursor.execute("SELECT * FROM leave_requests WHERE id = ?", (payload.request_id,))
    req = cursor.fetchone()
    if not req:
        conn.close()
        raise HTTPException(status_code=404, detail="Leave request not found")

    req_dict = dict(req)
    if req_dict["status"] != "Pending":
        conn.close()
        raise HTTPException(status_code=400, detail="Leave request has already been processed")

    # If manager, check if user is in their team
    if current_user["role"] == "Manager":
        cursor.execute("SELECT manager_id FROM users WHERE id = ?", (req_dict["employee_id"],))
        emp = cursor.fetchone()
        if not emp or emp["manager_id"] != current_user["id"]:
            conn.close()
            raise HTTPException(status_code=403, detail="Unauthorized to manage leaves of this employee")

    # Dates calculation
    start_dt = datetime.strptime(req_dict["start_date"], "%Y-%m-%d")
    end_dt = datetime.strptime(req_dict["end_date"], "%Y-%m-%d")
    leave_days = (end_dt - start_dt).days + 1

    if payload.status == "Approved":
        # Deduct balance if not unpaid
        if req_dict["leave_type"] != "unpaid":
            cursor.execute("SELECT remaining, used FROM leave_balance WHERE employee_id = ? AND leave_type = ?", 
                           (req_dict["employee_id"], req_dict["leave_type"]))
            bal = cursor.fetchone()
            if not bal or bal["remaining"] < leave_days:
                conn.close()
                raise HTTPException(status_code=400, detail="Employee has insufficient leave balance to approve this request.")
            
            new_remaining = bal["remaining"] - leave_days
            new_used = bal["used"] + leave_days
            
            cursor.execute("""
                UPDATE leave_balance 
                SET remaining = ?, used = ? 
                WHERE employee_id = ? AND leave_type = ?
            """, (new_remaining, new_used, req_dict["employee_id"], req_dict["leave_type"]))

        # Mark attendance table as "Leave" for those dates if they are in present or absent records
        # (or just let attendance calendar show it dynamically - our calendar will show it anyway)

    # Update request status
    cursor.execute("""
        UPDATE leave_requests 
        SET status = ?, approved_by = ? 
        WHERE id = ?
    """, (payload.status, current_user["id"], payload.request_id))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], f"Leave {payload.status}", f"Request ID: {payload.request_id}, Comment: {payload.comment}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    # Create user notification
    notification_msg = f"Your leave request for {req_dict['start_date']} to {req_dict['end_date']} has been {payload.status.lower()} by {current_user['first_name']}."
    cursor.execute("""
        INSERT INTO notifications (user_id, message, read_status, created_at)
        VALUES (?, ?, 0, ?)
    """, (req_dict["employee_id"], notification_msg, datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()

    return {"message": f"Leave request {payload.status.lower()} successfully."}

@router.get("/calendar")
def get_leave_calendar(current_user: dict = Depends(get_current_user_details)):
    # Retrieve all approved leaves to render in calendar
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT lr.id, lr.start_date, lr.end_date, lr.leave_type, u.first_name, u.last_name, u.department
        FROM leave_requests lr
        JOIN users u ON lr.employee_id = u.id
        WHERE lr.status = 'Approved'
    """)
    leaves = cursor.fetchall()
    conn.close()
    return [dict(l) for l in leaves]
