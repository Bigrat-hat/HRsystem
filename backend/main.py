from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
import asyncio
import os
import sys

# Import routers
from routes import auth, attendance, leave, payroll, onboarding
from db import init_db, seed_db, get_db_connection
from routes.attendance import send_email_alert

app = FastAPI(title="HRFlow API", version="1.0.0")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all. We can narrow if needed
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(attendance.router)
app.include_router(leave.router)
app.include_router(payroll.router)
app.include_router(onboarding.router)

@app.on_event("startup")
async def startup_event():
    # Make sure DB is initialized and seeded
    init_db()
    seed_db()
    
    # Start the late check-in checker background task
    asyncio.create_task(late_checkin_scheduler())

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "time": datetime.now().isoformat()}

async def check_late_employees():
    today = datetime.now().strftime("%Y-%m-%d")
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Get all employee role users
    cursor.execute("SELECT id, first_name, last_name, email FROM users WHERE role = 'Employee'")
    employees = cursor.fetchall()
    
    for emp in employees:
        emp_dict = dict(emp)
        emp_id = emp_dict["id"]
        
        # Check if checked in today
        cursor.execute("SELECT * FROM attendance WHERE employee_id = ? AND date = ?", (emp_id, today))
        att = cursor.fetchone()
        
        if not att:
            # Employee has not checked in by 10 AM
            send_email_alert(
                recipient_email="hradmin@hrflow.com",
                subject=f"LATE ALERT: {emp_dict['first_name']} {emp_dict['last_name']} has not checked in",
                body=f"Employee {emp_dict['first_name']} {emp_dict['last_name']} (ID: {emp_id}) has not checked in today ({today}) by 10:00 AM limit."
            )
            
            # Send alert email to employee as warning
            send_email_alert(
                recipient_email=emp_dict["email"],
                subject="Late Check-In Reminder",
                body=f"Dear {emp_dict['first_name']},\n\nThis is a friendly reminder that you have not checked in on HRFlow today ({today}). The daily check-in limit is 10:00 AM. Please check in as soon as possible.\n\nBest regards,\nHR Team"
            )
            
            # Insert a record in notifications table
            cursor.execute("""
                INSERT INTO notifications (user_id, message, read_status, created_at)
                VALUES (?, 'You have not checked in by 10:00 AM today.', 0, ?)
            """, (emp_id, datetime.now().strftime("%Y-%m-%d %H:%M:%S")))
            
    conn.commit()
    conn.close()

async def late_checkin_scheduler():
    """Runs a background loop checking if it's 10:00 AM, then flags late employees."""
    print("Late check-in background monitoring service started.")
    last_checked_date = ""
    while True:
        now = datetime.now()
        today = now.strftime("%Y-%m-%d")
        
        # If it is 10:00 AM (or later) and we haven't checked today
        if now.hour >= 10 and today != last_checked_date:
            try:
                await check_late_employees()
                last_checked_date = today
                print(f"Late check-in audit completed for today: {today}")
            except Exception as e:
                print(f"Error running late check-in audit: {e}")
                
        # Sleep for 60 seconds before checking time again
        await asyncio.sleep(60)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
