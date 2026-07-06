from fastapi import APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect
from datetime import datetime, timedelta
import sqlite3
import os
import sys
import json
import asyncio
import psutil

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_db_connection
from routes.auth import get_current_user_details, verify_token
from utils import send_email_alert

router = APIRouter(prefix="/api/attendance", tags=["attendance"])

class ConnectionManager:
    def __init__(self):
        self.active_connections = {}
        self.user_statuses = {}

    async def connect(self, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.active_connections[user_id] = websocket
        self.user_statuses[user_id] = "active"
        await self.broadcast_status_change()

    def disconnect(self, user_id: int):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
        self.user_statuses[user_id] = "offline"
        asyncio.create_task(self.broadcast_status_change())

    async def update_status(self, user_id: int, status: str):
        self.user_statuses[user_id] = status
        await self.broadcast_status_change()

    async def broadcast_status_change(self):
        payload = {
            "type": "status_update",
            "statuses": self.user_statuses
        }
        dead_connections = []
        for uid, ws in self.active_connections.items():
            try:
                await ws.send_text(json.dumps(payload))
            except Exception:
                dead_connections.append(uid)
        for uid in dead_connections:
            self.disconnect(uid)

manager_ws_connection = ConnectionManager()

@router.post("/check-in")
def check_in(current_user: dict = Depends(get_current_user_details)):
    employee_id = current_user["id"]
    today = datetime.now().strftime("%Y-%m-%d")
    now_time = datetime.now().strftime("%H:%M:%S")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Check if already checked in today
    cursor.execute("SELECT * FROM attendance WHERE employee_id = ? AND date = ?", (employee_id, today))
    record = cursor.fetchone()

    if record:
        conn.close()
        raise HTTPException(status_code=400, detail="Already checked in today")

    # Determine status (Late if check-in is after 10:00 AM)
    status_str = "Present"
    limit_time = datetime.strptime("10:00:00", "%H:%M:%S").time()
    check_in_time = datetime.strptime(now_time, "%H:%M:%S").time()
    
    is_late = check_in_time > limit_time
    if is_late:
        status_str = "Late"

    cursor.execute("""
        INSERT INTO attendance (employee_id, date, check_in, check_out, total_hours, status)
        VALUES (?, ?, ?, NULL, 0, ?)
    """, (employee_id, today, now_time, status_str))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (employee_id, "Check-in", f"Attendance Date: {today}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()

    # Send Late Check-in SMTP alert if late
    if is_late:
        send_email_alert(
            recipient_email="hradmin@hrflow.com",
            subject=f"Late Check-In Notification: {current_user['first_name']} {current_user['last_name']}",
            body=f"Employee {current_user['first_name']} {current_user['last_name']} checked in late today ({today}) at {now_time}."
        )

    return {"message": "Checked in successfully", "check_in": now_time, "status": status_str}

@router.post("/check-out")
def check_out(current_user: dict = Depends(get_current_user_details)):
    employee_id = current_user["id"]
    today = datetime.now().strftime("%Y-%m-%d")
    now_time = datetime.now().strftime("%H:%M:%S")

    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM attendance WHERE employee_id = ? AND date = ?", (employee_id, today))
    record = cursor.fetchone()

    if not record:
        conn.close()
        raise HTTPException(status_code=400, detail="Have not checked in today")

    record_dict = dict(record)
    if record_dict["check_out"] is not None:
        conn.close()
        raise HTTPException(status_code=400, detail="Already checked out today")

    # Calculate hours
    check_in_dt = datetime.strptime(record_dict["check_in"], "%H:%M:%S")
    check_out_dt = datetime.strptime(now_time, "%H:%M:%S")
    td = check_out_dt - check_in_dt
    hours = round(td.total_seconds() / 3600.0, 2)

    cursor.execute("""
        UPDATE attendance 
        SET check_out = ?, total_hours = ? 
        WHERE id = ?
    """, (now_time, hours, record_dict["id"]))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (employee_id, "Check-out", f"Attendance Date: {today}, Hours: {hours}", datetime.now().strftime("%Y-%m-%d %H:%M:%S")))

    conn.commit()
    conn.close()

    return {"message": "Checked out successfully", "check_out": now_time, "total_hours": hours}

@router.get("/status")
def get_today_status(current_user: dict = Depends(get_current_user_details)):
    employee_id = current_user["id"]
    today = datetime.now().strftime("%Y-%m-%d")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM attendance WHERE employee_id = ? AND date = ?", (employee_id, today))
    record = cursor.fetchone()
    conn.close()

    if record:
        return dict(record)
    return {"check_in": None, "check_out": None, "total_hours": 0, "status": "Absent"}

@router.get("/my-history")
def get_my_history(current_user: dict = Depends(get_current_user_details)):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM attendance 
        WHERE employee_id = ? 
        ORDER BY date DESC
    """, (current_user["id"],))
    history = cursor.fetchall()
    conn.close()
    return [dict(h) for h in history]

@router.get("/team-live")
def get_team_live_status(current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] not in ["Manager", "Super Admin", "HR Admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    
    # If Manager, limit to their team
    if current_user["role"] == "Manager":
        cursor.execute("SELECT id, first_name, last_name, email, role, department FROM users WHERE manager_id = ?", (current_user["id"],))
    else:
        cursor.execute("SELECT id, first_name, last_name, email, role, department FROM users")
    
    team_members = cursor.fetchall()
    
    # Get today's attendance for those members
    today = datetime.now().strftime("%Y-%m-%d")
    live_statuses = []
    
    for member in team_members:
        member_dict = dict(member)
        m_id = member_dict["id"]
        
        cursor.execute("SELECT check_in, total_hours, status FROM attendance WHERE employee_id = ? AND date = ?", (m_id, today))
        att = cursor.fetchone()
        att_dict = dict(att) if att else {"check_in": "-", "total_hours": 0.0, "status": "Absent"}
        
        # Get active/idle/offline from the ConnectionManager
        ws_status = manager_ws_connection.user_statuses.get(m_id, "offline")
        
        live_statuses.append({
            "id": m_id,
            "first_name": member_dict["first_name"],
            "last_name": member_dict["last_name"],
            "email": member_dict["email"],
            "department": member_dict["department"],
            "status": ws_status,  # active, idle, offline
            "check_in": att_dict["check_in"],
            "hours_worked": att_dict["total_hours"],
            "attendance_status": att_dict["status"]
        })
        
    conn.close()
    return live_statuses

# WebSocket endpoint
@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: int):
    await manager_ws_connection.connect(user_id, websocket)
    
    # Background task to monitor user idle time locally on Windows / fallback to CPU usage
    # Since server is running on the client machine, we can monitor the server's Windows system activity
    try:
        while True:
            # Receive ping or client reports
            try:
                data = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
                msg = json.loads(data)
                if msg.get("type") == "client_status":
                    # Client can explicitly send its status (active/idle)
                    client_status = msg.get("status", "active")
                    await manager_ws_connection.update_status(user_id, client_status)
            except asyncio.TimeoutError:
                # If client didn't send updates, check server machine idle state via Windows API or CPU usage
                status = "active"
                # Check Windows idle time using ctypes
                try:
                    import ctypes
                    class LASTINPUTINFO(ctypes.Structure):
                        _fields_ = [("cbSize", ctypes.c_uint), ("dwTime", ctypes.c_uint)]
                    
                    lii = LASTINPUTINFO()
                    lii.cbSize = ctypes.sizeof(LASTINPUTINFO)
                    if ctypes.windll.user32.GetLastInputInfo(ctypes.byref(lii)):
                        millis = ctypes.windll.kernel32.GetTickCount() - lii.dwTime
                        idle_secs = millis / 1000.0
                        if idle_secs > 30.0: # 30 seconds idle
                            status = "idle"
                except Exception:
                    # Fallback to psutil CPU usage
                    try:
                        cpu = psutil.cpu_percent(interval=None)
                        if cpu < 3.0: # If CPU is super idle
                            status = "idle"
                    except Exception:
                        pass
                
                await manager_ws_connection.update_status(user_id, status)
    except WebSocketDisconnect:
        manager_ws_connection.disconnect(user_id)
    except Exception:
        manager_ws_connection.disconnect(user_id)
