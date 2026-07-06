from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from pydantic import BaseModel
from datetime import datetime
import sqlite3
import os
import sys
import shutil

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_db_connection
from routes.auth import get_current_user_details, require_role

router = APIRouter(prefix="/api/onboarding", tags=["onboarding"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}

class ESignRequest(BaseModel):
    employee_id: int
    signature: str

@router.get("/tasks")
def get_onboarding_tasks(employee_id: int = None, current_user: dict = Depends(get_current_user_details)):
    target_id = employee_id if employee_id else current_user["id"]
    
    # Check permissions: employees can only view their own onboarding tasks
    if current_user["role"] == "Employee" and target_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM onboarding WHERE employee_id = ?", (target_id,))
    tasks = cursor.fetchall()
    
    # If no tasks exist, initialize standard onboarding tasks for them
    if not tasks:
        cursor.execute("SELECT role FROM users WHERE id = ?", (target_id,))
        user_exists = cursor.fetchone()
        if user_exists:
            standard_tasks = [
                "Upload ID Proof",
                "E-Sign Offer Letter",
                "Complete Profile Details",
                "Submit Bank Details",
                "HR Welcome Call"
            ]
            for t_name in standard_tasks:
                cursor.execute("""
                    INSERT INTO onboarding (employee_id, task_name, status, completed_on)
                    VALUES (?, ?, 'Pending', NULL)
                """, (target_id, t_name))
            conn.commit()
            
            cursor.execute("SELECT * FROM onboarding WHERE employee_id = ?", (target_id,))
            tasks = cursor.fetchall()

    conn.close()
    return [dict(t) for t in tasks]

@router.post("/tasks/{task_id}/complete")
def complete_onboarding_task(task_id: int, current_user: dict = Depends(get_current_user_details)):
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM onboarding WHERE id = ?", (task_id,))
    task = cursor.fetchone()
    if not task:
        conn.close()
        raise HTTPException(status_code=404, detail="Task not found")

    task_dict = dict(task)
    
    # Check permissions
    if current_user["role"] == "Employee" and task_dict["employee_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Unauthorized")

    completed_on = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cursor.execute("UPDATE onboarding SET status = 'Completed', completed_on = ? WHERE id = ?", (completed_on, task_id))
    
    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "Complete Onboarding Task", f"Task ID: {task_id}, Name: {task_dict['task_name']}", completed_on))

    conn.commit()
    conn.close()
    return {"message": "Task marked as completed", "completed_on": completed_on}

@router.post("/upload")
def upload_document(
    doc_type: str = Form(...),
    employee_id: int = Form(None),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user_details)
):
    target_id = employee_id if employee_id else current_user["id"]
    
    # Validation checks
    if current_user["role"] == "Employee" and target_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    # File format validation: PDF/JPG/PNG only
    _, ext = os.path.splitext(file.filename)
    ext = ext.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Invalid file type. Only PDF, JPG, and PNG files are allowed.")

    # Save file
    filename = f"{target_id}_{doc_type.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d%H%M%S')}{ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    conn = get_db_connection()
    cursor = conn.cursor()

    # Save to db
    uploaded_on = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    cursor.execute("""
        INSERT INTO documents (employee_id, doc_type, file_path, uploaded_on)
        VALUES (?, ?, ?, ?)
    """, (target_id, doc_type, file_path, uploaded_on))

    # Auto-complete matching onboarding task if it exists
    task_name_map = {
        "ID Proof": "Upload ID Proof",
        "Bank Details": "Submit Bank Details"
    }
    if doc_type in task_name_map:
        cursor.execute("""
            UPDATE onboarding 
            SET status = 'Completed', completed_on = ? 
            WHERE employee_id = ? AND task_name = ? AND status = 'Pending'
        """, (uploaded_on, target_id, task_name_map[doc_type]))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "Upload Document", f"Type: {doc_type}, Path: {filename}", uploaded_on))

    conn.commit()
    conn.close()

    return {"message": "Document uploaded successfully", "file_path": file_path}

@router.get("/documents")
def get_documents(employee_id: int = None, current_user: dict = Depends(get_current_user_details)):
    target_id = employee_id if employee_id else current_user["id"]
    
    # Check permissions
    if current_user["role"] == "Employee" and target_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, doc_type, file_path, uploaded_on FROM documents WHERE employee_id = ?", (target_id,))
    docs = cursor.fetchall()
    conn.close()
    
    result = []
    for d in docs:
        d_dict = dict(d)
        # return filename only for safety/clarity
        d_dict["filename"] = os.path.basename(d_dict["file_path"])
        result.append(d_dict)
        
    return result

@router.post("/esign")
def esign_offer_letter(payload: ESignRequest, current_user: dict = Depends(get_current_user_details)):
    # Check permissions
    if current_user["role"] == "Employee" and payload.employee_id != current_user["id"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Check if onboarding task exists
    cursor.execute("""
        SELECT * FROM onboarding 
        WHERE employee_id = ? AND task_name = 'E-Sign Offer Letter'
    """, (payload.employee_id,))
    task = cursor.fetchone()
    
    if not task:
        # Create it if it doesn't exist
        cursor.execute("""
            INSERT INTO onboarding (employee_id, task_name, status, completed_on)
            VALUES (?, 'E-Sign Offer Letter', 'Pending', NULL)
        """, (payload.employee_id,))
        conn.commit()

    completed_on = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    # Update status to Completed
    cursor.execute("""
        UPDATE onboarding 
        SET status = 'Completed', completed_on = ? 
        WHERE employee_id = ? AND task_name = 'E-Sign Offer Letter'
    """, (completed_on, payload.employee_id))

    # Add signed offer letter to documents
    esign_path = os.path.join(UPLOAD_DIR, f"{payload.employee_id}_Offer_Letter_Signed.txt")
    with open(esign_path, "w") as f:
        f.write(f"OFFER LETTER SIGNED ELECTRONICALLY\n")
        f.write(f"Employee ID: {payload.employee_id}\n")
        f.write(f"Signee: {current_user['first_name']} {current_user['last_name']}\n")
        f.write(f"Signature Text: {payload.signature}\n")
        f.write(f"Timestamp: {completed_on}\n")

    cursor.execute("""
        INSERT INTO documents (employee_id, doc_type, file_path, uploaded_on)
        VALUES (?, 'Offer Letter', ?, ?)
    """, (payload.employee_id, esign_path, completed_on))

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "E-Sign Offer Letter", f"Signature: {payload.signature}", completed_on))

    conn.commit()
    conn.close()

    return {"message": "Offer letter signed successfully"}
