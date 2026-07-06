from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel
from datetime import datetime
import sqlite3
import os
import sys

# ReportLab imports
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_db_connection
from routes.auth import get_current_user_details, require_role
from routes.attendance import send_email_alert

router = APIRouter(prefix="/api/payroll", tags=["payroll"])

class PayrollRunRequest(BaseModel):
    employee_id: int
    month: str # YYYY-MM
    bonus: float = 0.0
    deductions: float = 0.0

def generate_pdf_payslip(employee: dict, payroll: dict) -> str:
    pdf_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "payslips")
    os.makedirs(pdf_dir, exist_ok=True)
    pdf_path = os.path.join(pdf_dir, f"payslip_{employee['id']}_{payroll['month']}.pdf")

    # Setup document
    doc = SimpleDocTemplate(pdf_path, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
    story = []

    # Styles
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'TitleStyle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=24,
        textColor=colors.HexColor('#0f1b4c'),
        spaceAfter=15
    )
    
    subtitle_style = ParagraphStyle(
        'SubtitleStyle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        textColor=colors.HexColor('#546e7a'),
        spaceAfter=20
    )

    section_heading = ParagraphStyle(
        'SectionHeading',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=14,
        textColor=colors.HexColor('#0f1b4c'),
        spaceBefore=10,
        spaceAfter=10
    )

    normal_text = ParagraphStyle(
        'NormalText',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        spaceAfter=6
    )

    # Title & Header
    story.append(Paragraph("HRFlow Systems Inc.", title_style))
    story.append(Paragraph(f"PAYSLIP FOR THE MONTH OF: {payroll['month']}", subtitle_style))
    story.append(Spacer(1, 10))

    # Employee Details Grid
    details_data = [
        [Paragraph("<b>Employee Name:</b>", normal_text), Paragraph(f"{employee['first_name']} {employee['last_name']}", normal_text),
         Paragraph("<b>Date of Join:</b>", normal_text), Paragraph(f"{employee['join_date'] or '-'}", normal_text)],
        [Paragraph("<b>Email:</b>", normal_text), Paragraph(f"{employee['email']}", normal_text),
         Paragraph("<b>Department:</b>", normal_text), Paragraph(f"{employee['department'] or '-'}", normal_text)],
        [Paragraph("<b>Role:</b>", normal_text), Paragraph(f"{employee['role']}", normal_text),
         Paragraph("<b>Reference ID:</b>", normal_text), Paragraph(f"EMP-00{employee['id']}", normal_text)]
    ]
    details_table = Table(details_data, colWidths=[120, 160, 100, 140])
    details_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('TOPPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(details_table)
    story.append(Spacer(1, 20))

    # Earnings & Deductions Section
    story.append(Paragraph("Salary & Compensation Details", section_heading))
    
    payroll_data = [
        ["Description", "Amount (INR)"],
        ["Base Salary", f"Rs. {payroll['base_salary']:.2f}"],
        ["Bonus / Allowances", f"Rs. {payroll['bonus']:.2f}"],
        ["Deductions (Taxes / Leave Deductions)", f"-Rs. {payroll['deductions']:.2f}"],
        ["Net Take-Home Pay", f"Rs. {payroll['net_pay']:.2f}"]
    ]
    
    payroll_table = Table(payroll_data, colWidths=[350, 170])
    payroll_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0f1b4c')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e0e0e0')),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#f0f4ff')),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, -1), (-1, -1), 11),
    ]))
    story.append(payroll_table)
    story.append(Spacer(1, 30))

    # Footer note
    story.append(Paragraph("<i>This is a computer generated document and does not require a physical signature.</i>", normal_text))

    doc.build(story)
    return pdf_path

@router.post("/run")
def run_payroll(payload: PayrollRunRequest, current_user: dict = Depends(get_current_user_details)):
    # Verify auth: HR Admin or Super Admin
    if current_user["role"] not in ["HR Admin", "Super Admin"]:
        raise HTTPException(status_code=403, detail="Only HR Admin or Super Admin can run payroll")

    conn = get_db_connection()
    cursor = conn.cursor()

    # Get employee details
    cursor.execute("SELECT * FROM users WHERE id = ?", (payload.employee_id,))
    emp = cursor.fetchone()
    if not emp:
        conn.close()
        raise HTTPException(status_code=404, detail="Employee not found")

    emp_dict = dict(emp)

    # Check if payroll already run for this month
    cursor.execute("SELECT * FROM payroll WHERE employee_id = ? AND month = ?", (payload.employee_id, payload.month))
    existing = cursor.fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=400, detail=f"Payroll already generated for {emp_dict['first_name']} for {payload.month}")

    # Calculate net pay
    base_salary = emp_dict["salary"] if emp_dict["salary"] else 0.0
    net_pay = base_salary - payload.deductions + payload.bonus
    generated_on = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Save to database
    cursor.execute("""
        INSERT INTO payroll (employee_id, month, base_salary, deductions, bonus, net_pay, generated_on)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (payload.employee_id, payload.month, base_salary, payload.deductions, payload.bonus, net_pay, generated_on))

    payroll_id = cursor.lastrowid
    
    payroll_obj = {
        "id": payroll_id,
        "employee_id": payload.employee_id,
        "month": payload.month,
        "base_salary": base_salary,
        "deductions": payload.deductions,
        "bonus": payload.bonus,
        "net_pay": net_pay,
        "generated_on": generated_on
    }

    # Generate PDF
    pdf_path = generate_pdf_payslip(emp_dict, payroll_obj)

    # Audit Log
    cursor.execute("""
        INSERT INTO audit_logs (user_id, action, target, timestamp)
        VALUES (?, ?, ?, ?)
    """, (current_user["id"], "Run Payroll", f"Employee: {emp_dict['first_name']} {emp_dict['last_name']}, Month: {payload.month}", generated_on))

    conn.commit()
    conn.close()

    # SMTP Alert simulation (payslip email)
    send_email_alert(
        recipient_email=emp_dict["email"],
        subject=f"Payslip Issued for {payload.month}",
        body=f"Dear {emp_dict['first_name']},\n\nYour payslip for the month of {payload.month} has been successfully generated.\n\nTake-Home Net Salary: Rs. {net_pay:.2f}\n\nPlease find the attached PDF payslip in your HRFlow portal.\n\nBest regards,\nHR Team"
    )

    return {"message": "Payroll generated successfully", "net_pay": net_pay, "pdf_path": pdf_path}

@router.get("/history")
def get_payroll_history(current_user: dict = Depends(get_current_user_details)):
    # Employee sees their own history, Admins see all
    conn = get_db_connection()
    cursor = conn.cursor()

    if current_user["role"] in ["Super Admin", "HR Admin"]:
        cursor.execute("""
            SELECT p.*, u.first_name, u.last_name, u.email, u.department, u.role
            FROM payroll p
            JOIN users u ON p.employee_id = u.id
            ORDER BY p.month DESC, p.id DESC
        """)
    else:
        cursor.execute("""
            SELECT p.*, u.first_name, u.last_name, u.email, u.department, u.role
            FROM payroll p
            JOIN users u ON p.employee_id = u.id
            WHERE p.employee_id = ?
            ORDER BY p.month DESC
        """, (current_user["id"],))

    records = cursor.fetchall()
    conn.close()
    return [dict(r) for r in records]

@router.get("/download/{payroll_id}")
def download_payslip(payroll_id: int, current_user: dict = Depends(get_current_user_details)):
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM payroll WHERE id = ?", (payroll_id,))
    pay = cursor.fetchone()
    if not pay:
        conn.close()
        raise HTTPException(status_code=404, detail="Payslip record not found")

    pay_dict = dict(pay)
    
    # Check permissions: Employee can only download their own
    if current_user["role"] not in ["Super Admin", "HR Admin"] and pay_dict["employee_id"] != current_user["id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Unauthorized to download this payslip")

    pdf_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 
                            "payslips", f"payslip_{pay_dict['employee_id']}_{pay_dict['month']}.pdf")
    
    if not os.path.exists(pdf_path):
        # Regenerate if missing
        cursor.execute("SELECT * FROM users WHERE id = ?", (pay_dict["employee_id"],))
        emp = cursor.fetchone()
        if not emp:
            conn.close()
            raise HTTPException(status_code=404, detail="Employee not found")
        generate_pdf_payslip(dict(emp), pay_dict)

    conn.close()
    return FileResponse(pdf_path, media_type="application/pdf", filename=f"Payslip_{pay_dict['month']}.pdf")

@router.get("/stats")
def get_payroll_stats(current_user: dict = Depends(get_current_user_details)):
    if current_user["role"] not in ["Super Admin", "HR Admin"]:
        raise HTTPException(status_code=403, detail="Unauthorized")

    conn = get_db_connection()
    cursor = conn.cursor()
    # Average salary by department
    cursor.execute("""
        SELECT department, AVG(salary) as avg_salary, COUNT(*) as emp_count
        FROM users 
        WHERE department IS NOT NULL
        GROUP BY department
    """)
    dept_stats = cursor.fetchall()
    
    # Monthly payouts (last 6 months)
    cursor.execute("""
        SELECT month, SUM(net_pay) as total_payout
        FROM payroll
        GROUP BY month
        ORDER BY month DESC
        LIMIT 6
    """)
    monthly_payouts = cursor.fetchall()

    conn.close()
    return {
        "department_salaries": [dict(d) for d in dept_stats],
        "monthly_payouts": [dict(m) for m in monthly_payouts]
    }
