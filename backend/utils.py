import os
from datetime import datetime

def send_email_alert(recipient_email: str, subject: str, body: str):
    log_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "emails")
    os.makedirs(log_dir, exist_ok=True)
    log_file = os.path.join(log_dir, "emails.log")
    
    timestamp = datetime.now().isoformat()
    log_entry = f"[{timestamp}] TO: {recipient_email}\nSUBJECT: {subject}\nBODY:\n{body}\n{'-'*40}\n"
    
    with open(log_file, "a") as f:
        f.write(log_entry)
    print(f"SMTP ALERT SIMULATION: To {recipient_email} - {subject}")
