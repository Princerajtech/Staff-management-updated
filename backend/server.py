from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os, io, uuid, math, json, logging, zipfile, secrets, string, bcrypt, jwt, requests
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any

from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Request, Response, Query, Header, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

# ============ CONFIG ============
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@gardenia.com").lower()
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin@123")
SUPER_ADMIN_EMAIL = os.environ.get("SUPER_ADMIN_EMAIL", "owner@prtechsrijan.com").lower()
SUPER_ADMIN_PASSWORD = os.environ.get("SUPER_ADMIN_PASSWORD", "PrTech@2026")
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
APP_NAME = os.environ.get("APP_NAME", "digital-vault-erp")
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
FACE_MATCH_THRESHOLD = float(os.environ.get("FACE_MATCH_THRESHOLD", "0.55"))  # Euclidean distance threshold

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("vault")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]
app = FastAPI(title="Digital Vault ERP - SaaS")
api = APIRouter(prefix="/api")

# ============ STORAGE ============
_storage_key: Optional[str] = None
def init_storage():
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_KEY:
        return None
    try:
        r = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
        r.raise_for_status()
        _storage_key = r.json()["storage_key"]
        return _storage_key
    except Exception as e:
        logger.error(f"Storage init failed: {e}")
        return None

def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    if not key:
        raise HTTPException(500, "Storage unavailable")
    r = requests.put(f"{STORAGE_URL}/objects/{path}",
                     headers={"X-Storage-Key": key, "Content-Type": content_type}, data=data, timeout=120)
    if r.status_code == 403:
        global _storage_key
        _storage_key = None
        key = init_storage()
        r = requests.put(f"{STORAGE_URL}/objects/{path}",
                         headers={"X-Storage-Key": key, "Content-Type": content_type}, data=data, timeout=120)
    r.raise_for_status()
    return r.json()

def get_object(path: str):
    key = init_storage()
    if not key:
        raise HTTPException(500, "Storage unavailable")
    r = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if r.status_code == 403:
        global _storage_key
        _storage_key = None
        key = init_storage()
        r = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    r.raise_for_status()
    return r.content, r.headers.get("Content-Type", "application/octet-stream")

# ============ AUTH HELPERS ============
def hash_password(p): return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()
def verify_password(p, h):
    try: return bcrypt.checkpw(p.encode(), h.encode())
    except: return False

def create_access_token(uid, email, org_id, extra=None):
    payload = {"sub": uid, "email": email, "org_id": org_id,
               "exp": datetime.now(timezone.utc) + timedelta(hours=12), "type": "access"}
    if extra: payload.update(extra)
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def create_super_admin_token(uid, email):
    payload = {"sub": uid, "email": email,
               "exp": datetime.now(timezone.utc) + timedelta(hours=12), "type": "super_admin"}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def gen_unique_key(length: int = 8) -> str:
    chars = string.ascii_uppercase + string.digits
    # avoid look-alike chars
    chars = chars.replace("O", "").replace("0", "").replace("I", "").replace("1", "")
    return "".join(secrets.choice(chars) for _ in range(length))

def _extract_token(request: Request, authorization: Optional[str], cookie_name: str = "access_token"):
    token = request.cookies.get(cookie_name)
    if not token and authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    return token

async def get_current_user(request: Request, authorization: Optional[str] = Header(None)):
    token = _extract_token(request, authorization, "access_token")
    if not token:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(401, "Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

async def get_current_super_admin(request: Request, authorization: Optional[str] = Header(None)):
    token = _extract_token(request, authorization, "super_admin_token")
    if not token:
        raise HTTPException(401, "Not authenticated (super admin)")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "super_admin":
            raise HTTPException(401, "Invalid token type")
        sa = await db.super_admins.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not sa:
            raise HTTPException(401, "Super admin not found")
        return sa
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token")

async def admin_only(user: dict = Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(403, "Permission Not Granted: Contact your organization admin")
    return user

def require_perm(perm_key: str):
    async def _check(user: dict = Depends(get_current_user)):
        if user.get("role") == "admin":
            return user
        if not user.get("permissions", {}).get(perm_key, False):
            raise HTTPException(403, "Permission Not Granted: Contact your organization admin")
        return user
    return _check

# ============ ORG / SUBSCRIPTION HELPERS ============
async def get_org_for_user(user: dict) -> dict:
    org_id = user.get("org_id")
    if not org_id:
        raise HTTPException(403, "User has no organization")
    org = await db.organizations.find_one({"id": org_id}, {"_id": 0})
    if not org:
        raise HTTPException(404, "Organization not found")
    return org

def org_id_of(user: dict) -> str:
    oid = user.get("org_id")
    if not oid:
        raise HTTPException(403, "No organization context")
    return oid

async def compute_org_usage(org_id: str) -> dict:
    user_count = await db.users.count_documents({"org_id": org_id})
    files = await db.files.find({"org_id": org_id, "is_deleted": False}, {"_id": 0, "size": 1}).to_list(50000)
    storage_bytes = sum(int(f.get("size") or 0) for f in files)
    staff_count = await db.staff.count_documents({"org_id": org_id, "is_deleted": False})
    return {"user_count": user_count, "storage_bytes": storage_bytes, "staff_count": staff_count}

def _now_iso(): return datetime.now(timezone.utc).isoformat()

async def check_subscription(org: dict, write_op: bool = False):
    """Raise if org subscription does not allow operation."""
    status = org.get("status", "active")
    # 'inactive' status: block writes; allow reads with limited UI
    if status in ("suspended",):
        raise HTTPException(402, "Organization suspended. Contact PR TECH SRIJAN support.")
    if status == "payment_due" and write_op:
        raise HTTPException(402, "Subscription payment due. Renew to continue.")
    if status == "storage_full" and write_op:
        raise HTTPException(402, "Storage limit reached. Upgrade your plan.")
    if status == "user_limit_exceeded" and write_op:
        raise HTTPException(402, "User limit exceeded. Upgrade your plan.")
    # expiry check
    end = org.get("subscription_end")
    if end:
        try:
            if datetime.fromisoformat(end.replace("Z", "+00:00")) < datetime.now(timezone.utc):
                if write_op:
                    raise HTTPException(402, "Subscription expired. Renew to continue.")
        except Exception:
            pass

def require_active_org(write_op: bool = False):
    async def _check(user: dict = Depends(get_current_user)):
        org = await get_org_for_user(user)
        await check_subscription(org, write_op=write_op)
        return user
    return _check

async def refresh_org_status(org_id: str):
    org = await db.organizations.find_one({"id": org_id})
    if not org: return
    if org.get("status") == "suspended":
        return
    usage = await compute_org_usage(org_id)
    storage_limit = int(org.get("storage_limit_bytes", 5 * 1024**3))
    user_limit = int(org.get("user_limit", 10))
    new_status = "active"
    end = org.get("subscription_end")
    if end:
        try:
            if datetime.fromisoformat(end.replace("Z", "+00:00")) < datetime.now(timezone.utc):
                new_status = "payment_due"
        except Exception:
            pass
    if usage["storage_bytes"] >= storage_limit:
        new_status = "storage_full"
    if usage["user_count"] > user_limit:
        new_status = "user_limit_exceeded"
    await db.organizations.update_one(
        {"id": org_id},
        {"$set": {"status": new_status,
                  "current_user_count": usage["user_count"],
                  "current_storage_bytes": usage["storage_bytes"],
                  "current_staff_count": usage["staff_count"],
                  "updated_at": _now_iso()}})

# ============ ACTIVITY ============
async def log_activity(user: dict, action: str, target_type: str = "", target_id: str = "", details: str = ""):
    try:
        await db.activity.insert_one({
            "id": str(uuid.uuid4()),
            "org_id": user.get("org_id"),
            "user_id": user.get("id"),
            "user_email": user.get("email"),
            "user_name": user.get("name"),
            "action": action, "target_type": target_type, "target_id": target_id,
            "details": details, "at": _now_iso(),
        })
    except Exception as e:
        logger.error(f"Activity log failed: {e}")

# ============ SETTINGS (per org) ============
def default_settings(org_id: str) -> dict:
    return {
        "id": f"settings:{org_id}",
        "org_id": org_id,
        "school_name": "My Organization",
        "school_tagline": "Digital Vault ERP",
        "login_title": "Sign in to the Vault",
        "login_subtitle": "Authorized personnel only.",
        "login_image_file_id": None,
        "school_logo_file_id": None,
        "id_prefix": "STAFF-",
        "id_next_number": 1001,
        "id_padding": 4,
    }

async def get_settings_doc(org_id: str) -> dict:
    doc = await db.settings.find_one({"org_id": org_id}, {"_id": 0})
    if not doc:
        d = default_settings(org_id)
        d["created_at"] = _now_iso()
        await db.settings.insert_one(d)
        return {k: v for k, v in d.items() if k != "_id"}
    return {**default_settings(org_id), **doc}

async def next_staff_code(org_id: str) -> str:
    settings = await get_settings_doc(org_id)
    prefix = settings.get("id_prefix") or ""
    pad = settings.get("id_padding") or 0
    res = await db.settings.find_one_and_update(
        {"org_id": org_id},
        {"$inc": {"id_next_number": 1}},
        return_document=True,
    )
    n = (res or {}).get("id_next_number") or settings.get("id_next_number", 1001)
    code_n = n - 1 if n else settings.get("id_next_number", 1001)
    if pad:
        return f"{prefix}{str(code_n).zfill(pad)}"
    return f"{prefix}{code_n}"

# ============ MODELS ============
class LoginIn(BaseModel):
    email: str
    password: str
    org_key: Optional[str] = None  # unique_key

class VerifyKeyIn(BaseModel):
    org_key: str

class SuperAdminLoginIn(BaseModel):
    email: EmailStr
    password: str

class UserPermissions(BaseModel):
    can_add_staff: bool = True
    can_edit_staff: bool = True
    can_delete_staff: bool = False
    can_view_records: bool = True
    can_backup: bool = False
    can_manage_users: bool = False
    can_restore: bool = False
    can_issue_docs: bool = False
    can_view_activity: bool = False
    can_mark_attendance: bool = True
    can_manage_attendance: bool = False
    can_manage_branches: bool = False
    can_view_attendance_report: bool = False
    can_export_data: bool = False
    can_manage_subscription: bool = False
    can_view_dashboard_stats: bool = True
    can_manage_form_builder: bool = False
    can_manage_settings: bool = False

class UserCreate(BaseModel):
    email: EmailStr; password: str; name: str
    role: str = "staff"
    permissions: Optional[UserPermissions] = None
    staff_id: Optional[str] = None  # link to staff record

class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    permissions: Optional[UserPermissions] = None
    password: Optional[str] = None
    staff_id: Optional[str] = None

class OriginalDocItem(BaseModel):
    submitted: bool = False
    serial_no: Optional[str] = ""
    notes: Optional[str] = ""

class StaffOriginalDocs(BaseModel):
    marksheet: OriginalDocItem = OriginalDocItem()

class StaffDocuments(BaseModel):
    aadhaar: Optional[str] = None
    pan: Optional[str] = None
    passbook: Optional[str] = None
    marksheet: Optional[str] = None
    photo: Optional[str] = None
    face_ref: Optional[str] = None  # face reference photo file id

class StaffIn(BaseModel):
    model_config = {"extra": "allow"}
    full_name: str
    father_name: Optional[str] = ""
    mother_name: Optional[str] = ""
    dob: Optional[str] = ""
    gender: Optional[str] = ""
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    branch: str = "Head"
    joining_date: Optional[str] = ""
    class_assigned: Optional[str] = ""
    monthly_salary: Optional[float] = 0
    aadhaar_no: Optional[str] = ""
    pan_no: Optional[str] = ""
    bank_name: Optional[str] = ""
    account_no: Optional[str] = ""
    ifsc_code: Optional[str] = ""
    status: str = "active"
    documents: StaffDocuments = StaffDocuments()
    original_docs: StaffOriginalDocs = StaffOriginalDocs()
    extra_fields: Dict[str, Any] = {}
    extra_docs: Dict[str, Any] = {}
    # Optional login credentials for the staff
    login_username: Optional[str] = None
    login_password: Optional[str] = None
    create_login: Optional[bool] = False

class CustomField(BaseModel):
    id: str
    label: str
    type: str  # text|number|date|textarea|dropdown
    section: str = "identity"
    required: bool = False
    options: List[str] = []

class CustomDocSlot(BaseModel):
    id: str
    label: str
    required: bool = False

class FormConfig(BaseModel):
    fields: List[CustomField] = []
    docs: List[CustomDocSlot] = []

class SettingsIn(BaseModel):
    school_name: Optional[str] = None
    school_tagline: Optional[str] = None
    login_title: Optional[str] = None
    login_subtitle: Optional[str] = None
    login_image_file_id: Optional[str] = None
    school_logo_file_id: Optional[str] = None
    id_prefix: Optional[str] = None
    id_next_number: Optional[int] = None
    id_padding: Optional[int] = None

class IssueDocIn(BaseModel):
    staff_id: str
    doc_type: str
    reason: str
    expected_return: str
    notes: Optional[str] = ""

# ----- Multi-tenant new models -----
class OrgCreate(BaseModel):
    name: str
    contact_email: EmailStr
    contact_phone: Optional[str] = ""
    address: Optional[str] = ""
    admin_name: str = "Administrator"
    admin_password: str = "Admin@123"
    plan_id: Optional[str] = None
    user_limit: int = 10
    storage_limit_gb: float = 5.0
    months: int = 1
    notes: Optional[str] = ""

class OrgUpdate(BaseModel):
    name: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    address: Optional[str] = None
    status: Optional[str] = None
    plan_id: Optional[str] = None
    user_limit: Optional[int] = None
    storage_limit_gb: Optional[float] = None
    notes: Optional[str] = None
    unique_key: Optional[str] = None
    feature_flags: Optional[Dict[str, bool]] = None

class PlanIn(BaseModel):
    name: str
    description: Optional[str] = ""
    monthly_base_price: float = 999.0
    included_users: int = 10
    included_storage_gb: float = 5.0
    per_extra_user_price: float = 50.0
    per_extra_gb_price: float = 10.0
    is_active: bool = True
    is_featured: bool = False
    sort_order: int = 0

class PaymentGatewayConfig(BaseModel):
    razorpay_enabled: bool = False
    razorpay_key_id: Optional[str] = ""
    razorpay_key_secret: Optional[str] = ""
    payu_enabled: bool = False
    payu_merchant_key: Optional[str] = ""
    payu_merchant_salt: Optional[str] = ""
    payu_mode: Optional[str] = "test"  # test | live
    manual_enabled: bool = True
    upi_enabled: bool = False
    upi_id: Optional[str] = ""           # e.g. owner@oksbi
    upi_payee_name: Optional[str] = ""   # display name
    upi_qr_file_id: Optional[str] = None # file id of uploaded QR image
    upi_instructions: Optional[str] = "Scan the QR code and pay. Then fill the form below with your transaction details."

class ExtendSubscriptionIn(BaseModel):
    months: int = 1
    user_limit: Optional[int] = None
    storage_limit_gb: Optional[float] = None
    plan_id: Optional[str] = None
    notes: Optional[str] = ""
    payment_method: str = "manual"  # manual | razorpay | payu

class AttendanceSettingsIn(BaseModel):
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None
    radius_meters: int = 100
    present_until: str = "09:30"      # HH:MM
    short_leave_until: str = "10:30"  # HH:MM (between present_until and this = short_leave / late)
    half_day_until: str = "13:00"     # HH:MM (between short_leave_until and this = half_day)
    absent_after: Optional[str] = "14:00"  # after this time → mark as absent (with optional remark)
    # Check-out time slots
    out_on_time_after: Optional[str] = "17:00"   # >= this → on-time out
    out_half_day_before: Optional[str] = "13:00" # < this → half-day out
    out_early_before: Optional[str] = "16:00"    # between this and on-time → early/short-out
    enabled: bool = True

class AttendanceCheckIn(BaseModel):
    face_descriptor: List[float]
    lat: float
    lng: float
    accuracy: Optional[float] = None  # GPS accuracy in meters
    kind: Optional[str] = "in"        # in | out | break_start | break_end

class FaceRegisterIn(BaseModel):
    staff_id: str
    descriptor: List[float]

class BranchIn(BaseModel):
    name: str
    address: Optional[str] = ""
    phone: Optional[str] = ""
    head: Optional[str] = ""
    is_active: bool = True

class UPIPaymentRequestIn(BaseModel):
    months: int = 1
    user_limit: Optional[int] = None
    storage_limit_gb: Optional[float] = None
    plan_id: Optional[str] = None
    amount: float
    transaction_id: str
    paid_on: str       # YYYY-MM-DD
    contact_number: str
    notes: Optional[str] = ""

class PaymentApproveIn(BaseModel):
    extend_months: Optional[int] = None
    user_limit: Optional[int] = None
    storage_limit_gb: Optional[float] = None
    notes: Optional[str] = ""

# ============ DISTANCE HELPERS ============
def euclidean(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 999.0
    return math.sqrt(sum((float(x) - float(y)) ** 2 for x, y in zip(a, b)))

def haversine_m(lat1, lon1, lat2, lon2) -> float:
    R = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1); dl = math.radians(lon2 - lon1)
    a = math.sin(dp/2)**2 + math.cos(p1) * math.cos(p2) * math.sin(dl/2)**2
    return 2 * R * math.asin(math.sqrt(a))

# ============ PUBLIC ENDPOINTS ============
@api.get("/public/branding")
async def public_branding(org_key: Optional[str] = None):
    """Return branding for an org (by unique key) or default (demo) branding."""
    if org_key:
        org = await db.organizations.find_one({"unique_key": org_key.upper()}, {"_id": 0})
        if not org:
            raise HTTPException(404, "Invalid organization key")
        s = await get_settings_doc(org["id"])
        return {
            "school_name": s.get("school_name") or org.get("name"),
            "school_tagline": s.get("school_tagline"),
            "login_title": s.get("login_title"),
            "login_subtitle": s.get("login_subtitle"),
            "login_image_file_id": s.get("login_image_file_id"),
            "school_logo_file_id": s.get("school_logo_file_id"),
            "org_name": org.get("name"),
            "org_key": org.get("unique_key"),
            "org_status": org.get("status", "active"),
        }
    # demo / default branding
    return {
        "school_name": "PR TECH SRIJAN",
        "school_tagline": "Digital Vault ERP",
        "login_title": "Sign in",
        "login_subtitle": "Enter your organization key to continue.",
        "login_image_file_id": None, "school_logo_file_id": None,
    }

@api.post("/public/verify-key")
async def verify_org_key(payload: VerifyKeyIn):
    org = await db.organizations.find_one({"unique_key": payload.org_key.upper()}, {"_id": 0})
    if not org:
        raise HTTPException(404, "Invalid organization key")
    s = await get_settings_doc(org["id"])
    return {
        "org_id": org["id"],
        "org_key": org["unique_key"],
        "name": org["name"],
        "status": org.get("status", "active"),
        "school_name": s.get("school_name") or org["name"],
        "school_tagline": s.get("school_tagline"),
        "login_title": s.get("login_title"),
        "login_subtitle": s.get("login_subtitle"),
        "login_image_file_id": s.get("login_image_file_id"),
        "school_logo_file_id": s.get("school_logo_file_id"),
    }

@api.get("/public/plans")
async def list_public_plans():
    plans = await db.plans.find({"is_active": True}, {"_id": 0}).sort("sort_order", 1).to_list(50)
    return plans

@api.get("/public/files/{file_id}")
async def public_file(file_id: str):
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "File not found")
    dt = (rec.get("doc_type") or "")
    if not (dt.startswith("branding:")):
        raise HTTPException(403, "Not public")
    data, ct = get_object(rec["storage_path"])
    return Response(content=data, media_type=rec.get("content_type") or ct)

# ============ ORG AUTH ============
@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    ident = (data.email or "").strip().lower()
    q: Dict[str, Any] = {"$or": [{"email": ident}, {"username": ident}]}
    if data.org_key:
        org = await db.organizations.find_one({"unique_key": data.org_key.upper()})
        if not org:
            raise HTTPException(401, "Invalid organization key")
        q = {"$and": [{"org_id": org["id"]}, {"$or": [{"email": ident}, {"username": ident}]}]}
    user = await db.users.find_one(q)
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(401, "Invalid credentials")
    org = await db.organizations.find_one({"id": user.get("org_id")}, {"_id": 0})
    if not org:
        raise HTTPException(401, "Organization not found")
    if org.get("status") == "suspended":
        raise HTTPException(402, "Organization suspended. Contact support.")
    token = create_access_token(user["id"], user.get("email"), user["org_id"])
    response.set_cookie("access_token", token, httponly=True, secure=False, samesite="lax",
                        max_age=43200, path="/")
    await log_activity(user, "login", "auth")
    return {"id": user["id"], "email": user.get("email"), "username": user.get("username"),
            "name": user["name"],
            "role": user["role"], "permissions": user.get("permissions", {}),
            "org_id": user["org_id"], "org_name": org.get("name"), "org_key": org.get("unique_key"),
            "org_status": org.get("status", "active"),
            "staff_id": user.get("staff_id"),
            "access_token": token}

@api.post("/auth/logout")
async def logout(response: Response, user: dict = Depends(get_current_user)):
    response.delete_cookie("access_token", path="/")
    await log_activity(user, "logout", "auth")
    return {"ok": True}

@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    org = await db.organizations.find_one({"id": user.get("org_id")}, {"_id": 0})
    return {**user, "org_name": (org or {}).get("name"), "org_key": (org or {}).get("unique_key"),
            "org_status": (org or {}).get("status", "active")}

# ============ MY ORG (current org info, subscription, usage) ============
@api.get("/my-org")
async def my_org(user: dict = Depends(get_current_user)):
    org = await get_org_for_user(user)
    await refresh_org_status(org["id"])
    org = await db.organizations.find_one({"id": org["id"]}, {"_id": 0})
    plan = None
    if org.get("plan_id"):
        plan = await db.plans.find_one({"id": org["plan_id"]}, {"_id": 0})
    usage = await compute_org_usage(org["id"])
    return {"org": org, "plan": plan, "usage": usage,
            "storage_limit_bytes": int(org.get("storage_limit_bytes", 5 * 1024**3)),
            "user_limit": org.get("user_limit", 10)}

# ============ SUPER ADMIN AUTH ============
@api.post("/super-admin/login")
async def super_admin_login(data: SuperAdminLoginIn, response: Response):
    email = data.email.lower()
    sa = await db.super_admins.find_one({"email": email})
    if not sa or not verify_password(data.password, sa.get("password_hash", "")):
        raise HTTPException(401, "Invalid super admin credentials")
    token = create_super_admin_token(sa["id"], email)
    response.set_cookie("super_admin_token", token, httponly=True, secure=False, samesite="lax",
                        max_age=43200, path="/")
    return {"id": sa["id"], "email": sa["email"], "name": sa["name"], "access_token": token}

@api.post("/super-admin/logout")
async def super_admin_logout(response: Response):
    response.delete_cookie("super_admin_token", path="/")
    return {"ok": True}

@api.get("/super-admin/me")
async def super_admin_me(sa: dict = Depends(get_current_super_admin)):
    return sa

# ============ SUPER ADMIN: ORGANIZATIONS ============
@api.get("/super-admin/organizations")
async def sa_list_orgs(sa: dict = Depends(get_current_super_admin)):
    orgs = await db.organizations.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    # update usage on the fly
    for o in orgs:
        usage = await compute_org_usage(o["id"])
        o["current_user_count"] = usage["user_count"]
        o["current_storage_bytes"] = usage["storage_bytes"]
        o["current_staff_count"] = usage["staff_count"]
    return orgs

@api.post("/super-admin/organizations")
async def sa_create_org(payload: OrgCreate, sa: dict = Depends(get_current_super_admin)):
    # unique key
    key = gen_unique_key()
    while await db.organizations.find_one({"unique_key": key}):
        key = gen_unique_key()
    oid = str(uuid.uuid4())
    plan = None
    if payload.plan_id:
        plan = await db.plans.find_one({"id": payload.plan_id})
    storage_bytes = int(payload.storage_limit_gb * 1024**3)
    now = _now_iso()
    end = (datetime.now(timezone.utc) + timedelta(days=30 * max(1, payload.months))).isoformat()
    doc = {
        "id": oid, "unique_key": key, "name": payload.name,
        "contact_email": payload.contact_email.lower(),
        "contact_phone": payload.contact_phone, "address": payload.address,
        "status": "active",
        "plan_id": payload.plan_id,
        "user_limit": payload.user_limit, "storage_limit_gb": payload.storage_limit_gb,
        "storage_limit_bytes": storage_bytes,
        "current_user_count": 0, "current_storage_bytes": 0, "current_staff_count": 0,
        "subscription_start": now, "subscription_end": end,
        "notes": payload.notes,
        "created_at": now, "updated_at": now,
        "created_by": sa["id"],
    }
    await db.organizations.insert_one(doc)
    # seed admin user
    admin_uid = str(uuid.uuid4())
    await db.users.insert_one({
        "id": admin_uid, "org_id": oid,
        "email": payload.contact_email.lower(),
        "name": payload.admin_name, "role": "admin",
        "password_hash": hash_password(payload.admin_password),
        "permissions": UserPermissions(can_manage_users=True, can_delete_staff=True,
            can_backup=True, can_restore=True, can_issue_docs=True, can_view_activity=True,
            can_manage_attendance=True).model_dump(),
        "created_at": now,
    })
    # seed settings
    s = default_settings(oid)
    s["school_name"] = payload.name
    s["created_at"] = now
    await db.settings.insert_one(s)
    doc.pop("_id", None)
    return doc

@api.get("/super-admin/organizations/{oid}")
async def sa_get_org(oid: str, sa: dict = Depends(get_current_super_admin)):
    org = await db.organizations.find_one({"id": oid}, {"_id": 0})
    if not org: raise HTTPException(404, "Org not found")
    usage = await compute_org_usage(oid)
    org["usage"] = usage
    users = await db.users.find({"org_id": oid}, {"_id": 0, "password_hash": 0}).to_list(500)
    return {"org": org, "users": users}

@api.patch("/super-admin/organizations/{oid}")
async def sa_update_org(oid: str, payload: OrgUpdate, sa: dict = Depends(get_current_super_admin)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "storage_limit_gb" in update:
        update["storage_limit_bytes"] = int(update["storage_limit_gb"] * 1024**3)
    if "unique_key" in update:
        new_key = update["unique_key"].strip().upper()
        if not new_key or len(new_key) < 4:
            raise HTTPException(400, "Unique key must be at least 4 chars")
        exists = await db.organizations.find_one({"unique_key": new_key, "id": {"$ne": oid}})
        if exists: raise HTTPException(400, "Unique key already in use")
        update["unique_key"] = new_key
    update["updated_at"] = _now_iso()
    res = await db.organizations.update_one({"id": oid}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "Org not found")
    return await db.organizations.find_one({"id": oid}, {"_id": 0})

@api.post("/super-admin/organizations/{oid}/extend")
async def sa_extend_org(oid: str, payload: ExtendSubscriptionIn, sa: dict = Depends(get_current_super_admin)):
    org = await db.organizations.find_one({"id": oid})
    if not org: raise HTTPException(404, "Org not found")
    # base from later of now or current end
    end = org.get("subscription_end")
    base = datetime.now(timezone.utc)
    if end:
        try:
            cur = datetime.fromisoformat(end.replace("Z", "+00:00"))
            if cur > base: base = cur
        except Exception: pass
    new_end = (base + timedelta(days=30 * max(1, payload.months))).isoformat()
    update: Dict[str, Any] = {
        "subscription_end": new_end, "status": "active",
        "updated_at": _now_iso(),
    }
    if payload.user_limit is not None: update["user_limit"] = payload.user_limit
    if payload.storage_limit_gb is not None:
        update["storage_limit_gb"] = payload.storage_limit_gb
        update["storage_limit_bytes"] = int(payload.storage_limit_gb * 1024**3)
    if payload.plan_id: update["plan_id"] = payload.plan_id
    await db.organizations.update_one({"id": oid}, {"$set": update})
    # record payment
    await db.payments.insert_one({
        "id": str(uuid.uuid4()), "org_id": oid,
        "method": payload.payment_method, "status": "success",
        "amount": 0,  # super admin extension, amount n/a or manual
        "months": payload.months,
        "notes": payload.notes,
        "created_at": _now_iso(), "by_super_admin": sa["id"],
    })
    return await db.organizations.find_one({"id": oid}, {"_id": 0})

@api.post("/super-admin/organizations/{oid}/regenerate-key")
async def sa_regen_key(oid: str, sa: dict = Depends(get_current_super_admin)):
    new_key = gen_unique_key()
    while await db.organizations.find_one({"unique_key": new_key}):
        new_key = gen_unique_key()
    await db.organizations.update_one({"id": oid}, {"$set": {"unique_key": new_key, "updated_at": _now_iso()}})
    return {"unique_key": new_key}

@api.delete("/super-admin/organizations/{oid}")
async def sa_delete_org(oid: str, sa: dict = Depends(get_current_super_admin)):
    org = await db.organizations.find_one({"id": oid})
    if not org: raise HTTPException(404, "Org not found")
    # soft delete: mark suspended; don't drop data
    await db.organizations.update_one({"id": oid}, {"$set": {"status": "suspended", "deleted_at": _now_iso()}})
    return {"ok": True}

@api.get("/super-admin/organizations/{oid}/activity")
async def sa_org_activity(oid: str, limit: int = 200, sa: dict = Depends(get_current_super_admin)):
    return await db.activity.find({"org_id": oid}, {"_id": 0}).sort("at", -1).to_list(min(limit, 1000))

@api.get("/super-admin/activity")
async def sa_global_activity(limit: int = 200, sa: dict = Depends(get_current_super_admin)):
    return await db.activity.find({}, {"_id": 0}).sort("at", -1).to_list(min(limit, 1000))

@api.get("/super-admin/stats")
async def sa_stats(sa: dict = Depends(get_current_super_admin)):
    orgs_count = await db.organizations.count_documents({})
    active_count = await db.organizations.count_documents({"status": "active"})
    suspended = await db.organizations.count_documents({"status": "suspended"})
    payment_due = await db.organizations.count_documents({"status": "payment_due"})
    users_count = await db.users.count_documents({})
    staff_count = await db.staff.count_documents({"is_deleted": False})
    files_count = await db.files.count_documents({"is_deleted": False})
    files = await db.files.find({"is_deleted": False}, {"_id": 0, "size": 1}).to_list(200000)
    total_bytes = sum(int(f.get("size") or 0) for f in files)
    payments_count = await db.payments.count_documents({})
    revenue_files = await db.payments.find({"status": "success"}, {"_id": 0, "amount": 1}).to_list(10000)
    revenue = sum(float(p.get("amount") or 0) for p in revenue_files)
    return {
        "organizations": {"total": orgs_count, "active": active_count,
                          "suspended": suspended, "payment_due": payment_due},
        "users": users_count, "staff": staff_count, "files": files_count,
        "storage_bytes": total_bytes, "payments": payments_count, "revenue": revenue,
    }

# ============ SUPER ADMIN: PLANS ============
@api.get("/super-admin/plans")
async def sa_list_plans(sa: dict = Depends(get_current_super_admin)):
    return await db.plans.find({}, {"_id": 0}).sort("sort_order", 1).to_list(100)

@api.post("/super-admin/plans")
async def sa_create_plan(payload: PlanIn, sa: dict = Depends(get_current_super_admin)):
    pid = str(uuid.uuid4())
    doc = payload.model_dump()
    doc.update({"id": pid, "created_at": _now_iso(), "updated_at": _now_iso()})
    await db.plans.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.patch("/super-admin/plans/{pid}")
async def sa_update_plan(pid: str, payload: PlanIn, sa: dict = Depends(get_current_super_admin)):
    update = payload.model_dump()
    update["updated_at"] = _now_iso()
    res = await db.plans.update_one({"id": pid}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "Plan not found")
    return await db.plans.find_one({"id": pid}, {"_id": 0})

@api.delete("/super-admin/plans/{pid}")
async def sa_delete_plan(pid: str, sa: dict = Depends(get_current_super_admin)):
    res = await db.plans.delete_one({"id": pid})
    if res.deleted_count == 0: raise HTTPException(404, "Plan not found")
    return {"ok": True}

# ============ SUPER ADMIN: PAYMENT GATEWAY CONFIG ============
@api.get("/super-admin/payment-config")
async def sa_get_payment_config(sa: dict = Depends(get_current_super_admin)):
    cfg = await db.payment_config.find_one({"id": "default"}, {"_id": 0})
    if not cfg:
        cfg = PaymentGatewayConfig().model_dump()
        cfg["id"] = "default"
    return cfg

@api.put("/super-admin/payment-config")
async def sa_set_payment_config(payload: PaymentGatewayConfig, sa: dict = Depends(get_current_super_admin)):
    doc = payload.model_dump()
    doc["id"] = "default"
    doc["updated_at"] = _now_iso()
    await db.payment_config.update_one({"id": "default"}, {"$set": doc}, upsert=True)
    return doc

@api.get("/super-admin/payments")
async def sa_list_payments(org_id: Optional[str] = None, sa: dict = Depends(get_current_super_admin)):
    q: Dict[str, Any] = {}
    if org_id: q["org_id"] = org_id
    return await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)

# ============ SUPER ADMIN: BACKUP ANY ORG ============
@api.get("/super-admin/organizations/{oid}/backup")
async def sa_backup_org(oid: str, sa: dict = Depends(get_current_super_admin)):
    org = await db.organizations.find_one({"id": oid}, {"_id": 0})
    if not org: raise HTTPException(404, "Org not found")
    return await _build_backup_zip(oid, org_name=org.get("name", "org"))

# ============ SUPER ADMIN: IMPERSONATE ORG ADMIN ============
@api.post("/super-admin/organizations/{oid}/impersonate")
async def sa_impersonate(oid: str, sa: dict = Depends(get_current_super_admin)):
    org = await db.organizations.find_one({"id": oid})
    if not org: raise HTTPException(404, "Org not found")
    admin_u = await db.users.find_one({"org_id": oid, "role": "admin"}, sort=[("created_at", 1)])
    if not admin_u:
        raise HTTPException(404, "No admin user found for this organization")
    token = create_access_token(admin_u["id"], admin_u.get("email") or "admin", oid,
                                 extra={"impersonator": sa["id"]})
    return {"access_token": token, "org_id": oid, "org_key": org.get("unique_key"),
            "admin_email": admin_u.get("email"), "admin_name": admin_u.get("name")}

# ============ SUPER ADMIN: SITE CONTENT (public website CMS) ============
@api.get("/public/site-content")
async def get_site_content():
    doc = await db.site_content.find_one({"id": "default"}, {"_id": 0})
    if not doc:
        doc = {"id": "default"}
    return doc

@api.put("/super-admin/site-content")
async def sa_set_site_content(payload: Dict[str, Any], sa: dict = Depends(get_current_super_admin)):
    payload["id"] = "default"
    payload["updated_at"] = _now_iso()
    await db.site_content.update_one({"id": "default"}, {"$set": payload}, upsert=True)
    return await db.site_content.find_one({"id": "default"}, {"_id": 0})

@api.post("/super-admin/site-content/upload-image")
async def sa_upload_site_image(slot: str = Form(...), file: UploadFile = File(...),
                                sa: dict = Depends(get_current_super_admin)):
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "png"
    if ext not in {"jpg","jpeg","png","webp","svg"}:
        raise HTTPException(400, "Only image files allowed")
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/_public/site_{slot}_{file_id}.{ext}"
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(400, "Max 8MB")
    result = put_object(path, data, file.content_type or "image/png")
    rec = {"id": file_id, "org_id": None, "staff_id": None,
           "doc_type": f"branding:site_{slot}",
           "storage_path": result["path"], "original_filename": file.filename,
           "content_type": file.content_type, "size": result.get("size", len(data)),
           "is_deleted": False, "created_at": _now_iso()}
    await db.files.insert_one(rec)
    await db.site_content.update_one({"id": "default"},
        {"$set": {f"{slot}_image_id": file_id, "updated_at": _now_iso()}}, upsert=True)
    return {"file_id": file_id}

# ============ STATS ============
@api.get("/stats")
async def stats(user: dict = Depends(require_active_org(write_op=False))):
    oid = org_id_of(user)
    q = {"org_id": oid, "is_deleted": False}
    total = await db.staff.count_documents(q)
    active = await db.staff.count_documents({**q, "status": "active"})
    inactive = await db.staff.count_documents({**q, "status": "inactive"})
    deleted = await db.staff.count_documents({"org_id": oid, "is_deleted": True})
    docs = await db.files.count_documents({"org_id": oid, "is_deleted": False})
    pending = await db.staff.count_documents({**q,
        "original_docs.marksheet.submitted": {"$ne": True}})
    issued = await db.issued_docs.count_documents({"org_id": oid, "returned": False})
    return {"total_staff": total, "active": active, "inactive": inactive,
            "deleted": deleted, "total_documents": docs, "pending": pending, "issued": issued}

# ============ STAFF CRUD ============
@api.post("/staff")
async def create_staff(payload: StaffIn, user: dict = Depends(require_perm("can_add_staff"))):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    oid = user["org_id"]
    now = _now_iso()
    sid = str(uuid.uuid4())
    code = await next_staff_code(oid)
    data = payload.model_dump()
    # extract login fields before storing on staff
    create_login = bool(data.pop("create_login", False))
    login_username = (data.pop("login_username", None) or "").strip().lower()
    login_password = data.pop("login_password", None)
    doc = data
    doc.update({"id": sid, "org_id": oid, "staff_code": code, "is_deleted": False,
                "created_at": now, "updated_at": now,
                "created_by": user["id"], "inactive_date": None})
    if doc.get("status") == "inactive":
        doc["inactive_date"] = now
    await db.staff.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(user, "create_staff", "staff", sid, f"{code} - {payload.full_name}")
    # Optional: create a login user linked to this staff
    if create_login and login_username and login_password:
        cur_users = await db.users.count_documents({"org_id": oid})
        if cur_users < int(org.get("user_limit", 10)):
            exists = await db.users.find_one({"org_id": oid,
                "$or": [{"email": login_username}, {"username": login_username}]})
            if not exists:
                await db.users.insert_one({
                    "id": str(uuid.uuid4()), "org_id": oid,
                    "email": login_username, "username": login_username,
                    "name": payload.full_name, "role": "staff",
                    "password_hash": hash_password(login_password),
                    "permissions": UserPermissions(can_mark_attendance=True,
                        can_view_records=False, can_add_staff=False,
                        can_edit_staff=False).model_dump(),
                    "staff_id": sid, "created_at": now,
                })
                doc["login_created"] = True
                doc["login_username"] = login_username
                await log_activity(user, "create_staff_login", "user", sid, login_username)
    return doc

@api.get("/staff")
async def list_staff(status: Optional[str] = Query(None), branch: Optional[str] = None,
                     deleted: bool = False, search: Optional[str] = None,
                     user: dict = Depends(require_perm("can_view_records"))):
    q: Dict[str, Any] = {"org_id": user["org_id"], "is_deleted": deleted}
    if status: q["status"] = status
    if branch: q["branch"] = branch
    if search: q["full_name"] = {"$regex": search, "$options": "i"}
    return await db.staff.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)

@api.get("/staff/{sid}")
async def get_staff(sid: str, user: dict = Depends(require_perm("can_view_records"))):
    s = await db.staff.find_one({"id": sid, "org_id": user["org_id"]}, {"_id": 0})
    if not s: raise HTTPException(404, "Staff not found")
    return s

@api.patch("/staff/{sid}")
async def update_staff(sid: str, payload: StaffIn, user: dict = Depends(require_perm("can_edit_staff"))):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    now = _now_iso()
    existing = await db.staff.find_one({"id": sid, "org_id": user["org_id"]})
    if not existing: raise HTTPException(404, "Staff not found")
    data = payload.model_dump()
    create_login = bool(data.pop("create_login", False))
    login_username = (data.pop("login_username", None) or "").strip().lower()
    login_password = data.pop("login_password", None)
    update = data
    update["updated_at"] = now
    if update.get("status") == "inactive" and existing.get("status") != "inactive":
        update["inactive_date"] = now
    elif update.get("status") == "active":
        update["inactive_date"] = None
    await db.staff.update_one({"id": sid, "org_id": user["org_id"]}, {"$set": update})
    s = await db.staff.find_one({"id": sid}, {"_id": 0})
    await log_activity(user, "update_staff", "staff", sid, payload.full_name)
    # Login account create/update
    if create_login and login_username:
        exists = await db.users.find_one({"org_id": user["org_id"], "staff_id": sid})
        if exists:
            upd = {"username": login_username, "email": login_username,
                   "name": payload.full_name}
            if login_password:
                upd["password_hash"] = hash_password(login_password)
            await db.users.update_one({"id": exists["id"]}, {"$set": upd})
            s["login_username"] = login_username
        elif login_password:
            cur_users = await db.users.count_documents({"org_id": user["org_id"]})
            if cur_users < int(org.get("user_limit", 10)):
                clash = await db.users.find_one({"org_id": user["org_id"],
                    "$or": [{"email": login_username}, {"username": login_username}]})
                if not clash:
                    await db.users.insert_one({
                        "id": str(uuid.uuid4()), "org_id": user["org_id"],
                        "email": login_username, "username": login_username,
                        "name": payload.full_name, "role": "staff",
                        "password_hash": hash_password(login_password),
                        "permissions": UserPermissions(can_mark_attendance=True,
                            can_view_records=False, can_add_staff=False,
                            can_edit_staff=False).model_dump(),
                        "staff_id": sid, "created_at": now,
                    })
                    s["login_username"] = login_username
    return s

@api.delete("/staff/{sid}")
async def soft_delete_staff(sid: str, user: dict = Depends(require_perm("can_delete_staff"))):
    res = await db.staff.update_one({"id": sid, "org_id": user["org_id"]},
        {"$set": {"is_deleted": True, "deleted_at": _now_iso()}})
    if res.matched_count == 0: raise HTTPException(404, "Staff not found")
    await log_activity(user, "delete_staff", "staff", sid)
    return {"ok": True}

@api.post("/staff/{sid}/restore")
async def restore_staff(sid: str, user: dict = Depends(require_perm("can_restore"))):
    res = await db.staff.update_one({"id": sid, "org_id": user["org_id"]},
        {"$set": {"is_deleted": False}, "$unset": {"deleted_at": ""}})
    if res.matched_count == 0: raise HTTPException(404, "Staff not found")
    await log_activity(user, "restore_staff", "staff", sid)
    return {"ok": True}

@api.delete("/staff/{sid}/permanent")
async def permanent_delete(sid: str, user: dict = Depends(admin_only)):
    await db.staff.delete_one({"id": sid, "org_id": user["org_id"]})
    await db.files.update_many({"staff_id": sid, "org_id": user["org_id"]}, {"$set": {"is_deleted": True}})
    await log_activity(user, "purge_staff", "staff", sid)
    return {"ok": True}

# ============ FILES ============
@api.post("/staff/{sid}/upload")
async def upload_file(sid: str, doc_type: str = Form(...), file: UploadFile = File(...),
                      user: dict = Depends(require_perm("can_edit_staff"))):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    if doc_type not in {"aadhaar", "pan", "passbook", "marksheet", "photo", "face_ref"}:
        raise HTTPException(400, "Invalid doc_type")
    staff = await db.staff.find_one({"id": sid, "org_id": user["org_id"]})
    if not staff: raise HTTPException(404, "Staff not found")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "bin"
    if ext not in {"pdf", "jpg", "jpeg", "png", "webp"}:
        raise HTTPException(400, "Only PDF/JPG/PNG/WEBP allowed")
    file_id = str(uuid.uuid4())
    branch = staff.get("branch", "Head").lower().replace(" ", "_")
    status_folder = staff.get("status", "active")
    path = f"{APP_NAME}/{user['org_id']}/{branch}/{status_folder}/{sid}/{doc_type}_{file_id}.{ext}"
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 15MB)")
    # storage limit check
    await refresh_org_status(user["org_id"])
    org = await db.organizations.find_one({"id": user["org_id"]})
    if org.get("status") in ("storage_full", "suspended", "payment_due", "user_limit_exceeded"):
        await check_subscription(org, write_op=True)
    storage_limit = int(org.get("storage_limit_bytes", 5 * 1024**3))
    usage = await compute_org_usage(user["org_id"])
    if usage["storage_bytes"] + len(data) > storage_limit:
        raise HTTPException(402, "Storage limit reached. Upgrade your plan.")
    result = put_object(path, data, file.content_type or "application/octet-stream")
    rec = {"id": file_id, "org_id": user["org_id"], "staff_id": sid, "doc_type": doc_type,
           "storage_path": result["path"], "original_filename": file.filename,
           "content_type": file.content_type, "size": result.get("size", len(data)),
           "is_deleted": False, "created_at": _now_iso()}
    await db.files.insert_one(rec)
    await db.staff.update_one({"id": sid}, {"$set": {f"documents.{doc_type}": file_id, "updated_at": _now_iso()}})
    rec.pop("_id", None)
    await log_activity(user, f"upload_{doc_type}", "staff", sid, file.filename or "")
    return rec

@api.get("/staff/{sid}/files")
async def staff_files(sid: str, user: dict = Depends(require_perm("can_view_records"))):
    return await db.files.find({"staff_id": sid, "org_id": user["org_id"], "is_deleted": False},
                               {"_id": 0}).to_list(50)

@api.get("/files/{file_id}")
async def download_file(file_id: str, request: Request,
                        authorization: Optional[str] = Header(None),
                        auth: Optional[str] = Query(None)):
    token = request.cookies.get("access_token") or request.cookies.get("super_admin_token")
    if not token and authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    if not token and auth: token = auth
    if not token: raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except Exception:
        raise HTTPException(401, "Invalid token")
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec: raise HTTPException(404, "File not found")
    # access control: same org OR super admin
    if payload.get("type") != "super_admin":
        if rec.get("org_id") and rec["org_id"] != payload.get("org_id"):
            raise HTTPException(403, "Not allowed")
    data, ct = get_object(rec["storage_path"])
    return Response(content=data, media_type=rec.get("content_type") or ct)

# ============ ISSUED DOCS ============
@api.post("/issued-docs")
async def issue_doc(payload: IssueDocIn, user: dict = Depends(require_perm("can_issue_docs"))):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    staff = await db.staff.find_one({"id": payload.staff_id, "org_id": user["org_id"]})
    if not staff: raise HTTPException(404, "Staff not found")
    rec = {
        "id": str(uuid.uuid4()), "org_id": user["org_id"],
        "staff_id": payload.staff_id, "staff_name": staff.get("full_name"),
        "doc_type": payload.doc_type, "reason": payload.reason,
        "expected_return": payload.expected_return, "notes": payload.notes,
        "issued_at": _now_iso(), "issued_by": user.get("name"), "issued_by_id": user.get("id"),
        "returned": False, "returned_at": None,
    }
    await db.issued_docs.insert_one(rec)
    rec.pop("_id", None)
    await log_activity(user, "issue_doc", "issued_doc", rec["id"], f"{payload.doc_type} to {staff.get('full_name')}")
    return rec

@api.get("/issued-docs")
async def list_issued(returned: Optional[bool] = None, user: dict = Depends(require_perm("can_view_records"))):
    q: Dict[str, Any] = {"org_id": user["org_id"]}
    if returned is not None: q["returned"] = returned
    return await db.issued_docs.find(q, {"_id": 0}).sort("issued_at", -1).to_list(500)

@api.post("/issued-docs/{iid}/return")
async def return_doc(iid: str, user: dict = Depends(require_perm("can_issue_docs"))):
    rec = await db.issued_docs.find_one({"id": iid, "org_id": user["org_id"]})
    if not rec: raise HTTPException(404, "Not found")
    if rec.get("returned"): raise HTTPException(400, "Already returned")
    now = _now_iso()
    await db.issued_docs.update_one({"id": iid}, {"$set": {"returned": True, "returned_at": now,
                                                            "returned_by": user.get("name")}})
    updated = await db.issued_docs.find_one({"id": iid}, {"_id": 0})
    await log_activity(user, "return_doc", "issued_doc", iid)
    return updated

# ============ ACTIVITY ============
@api.get("/activity")
async def list_activity(user_id: Optional[str] = None, action: Optional[str] = None,
                        limit: int = 200, user: dict = Depends(admin_only)):
    q: Dict[str, Any] = {"org_id": user["org_id"]}
    if user_id: q["user_id"] = user_id
    if action: q["action"] = action
    return await db.activity.find(q, {"_id": 0}).sort("at", -1).to_list(min(limit, 1000))

# ============ BACKUP ============
def _staff_pdf_bytes(s: dict, photo_bytes: Optional[bytes] = None, org_name: str = "Organization") -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=15*mm, rightMargin=15*mm,
                            topMargin=15*mm, bottomMargin=15*mm)
    styles = getSampleStyleSheet()
    h = ParagraphStyle("h", parent=styles["Heading1"], fontSize=18, textColor=colors.HexColor("#1a3c5a"))
    sub = ParagraphStyle("s", parent=styles["Normal"], fontSize=9, textColor=colors.grey)
    story = [Paragraph(org_name.upper(), h),
             Paragraph("Digital Vault - Staff Record", sub), Spacer(1, 8)]
    head = [[]]
    if photo_bytes:
        try:
            img = RLImage(io.BytesIO(photo_bytes), width=30*mm, height=36*mm)
            head[0].append(img)
        except Exception: pass
    head[0].append(Paragraph(f"<b>{s.get('full_name','')}</b><br/>Staff ID: <b>{s.get('staff_code') or s.get('id','')}</b><br/>{s.get('branch','')} Branch - {s.get('status','')}", styles["Normal"]))
    t = Table(head, colWidths=[35*mm, 130*mm])
    t.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP")]))
    story.append(t); story.append(Spacer(1, 10))
    rows = [
        ["Father", s.get("father_name",""), "Mother", s.get("mother_name","")],
        ["DOB", s.get("dob",""), "Gender", s.get("gender","")],
        ["Phone", s.get("phone",""), "Email", s.get("email","")],
        ["Joining", s.get("joining_date",""), "Class", s.get("class_assigned","")],
        ["Salary", f"Rs. {s.get('monthly_salary','')}", "Status", s.get("status","")],
        ["Aadhaar No", s.get("aadhaar_no",""), "PAN No", s.get("pan_no","")],
        ["Bank", s.get("bank_name",""), "A/C No", s.get("account_no","")],
        ["IFSC", s.get("ifsc_code",""), "Inactive Date", s.get("inactive_date","") or "-"],
        ["Address", s.get("address",""), "", ""],
    ]
    tbl = Table(rows, colWidths=[30*mm, 60*mm, 30*mm, 60*mm])
    tbl.setStyle(TableStyle([
        ("FONTSIZE",(0,0),(-1,-1),9),
        ("BACKGROUND",(0,0),(0,-1),colors.HexColor("#f1f5f9")),
        ("BACKGROUND",(2,0),(2,-1),colors.HexColor("#f1f5f9")),
        ("GRID",(0,0),(-1,-1),0.3,colors.HexColor("#cbd5e1")),
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"), ("LEFTPADDING",(0,0),(-1,-1),6),
        ("TOPPADDING",(0,0),(-1,-1),5), ("BOTTOMPADDING",(0,0),(-1,-1),5),
    ]))
    story.append(tbl); story.append(Spacer(1, 8))
    od = s.get("original_docs", {}) or {}
    od_rows = [["Document", "Submitted", "Serial / Roll No", "Notes"]]
    item = od.get("marksheet", {}) or {}
    od_rows.append(["MARKSHEET", "Yes" if item.get("submitted") else "No",
                    item.get("serial_no",""), item.get("notes","")])
    od_t = Table(od_rows, colWidths=[35*mm, 25*mm, 55*mm, 65*mm])
    od_t.setStyle(TableStyle([
        ("FONTSIZE",(0,0),(-1,-1),9),
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#1a3c5a")),
        ("TEXTCOLOR",(0,0),(-1,0),colors.white),
        ("GRID",(0,0),(-1,-1),0.3,colors.HexColor("#cbd5e1")),
    ]))
    story.append(Paragraph("<b>Original Documents Submitted</b>", styles["Heading4"]))
    story.append(od_t)
    story.append(Spacer(1, 12))
    story.append(Paragraph("DEVELOPED BY PR TECH SRIJAN", sub))
    doc.build(story)
    return buf.getvalue()

async def _build_backup_zip(oid: str, branch: Optional[str] = None, status: Optional[str] = None, org_name: str = "Organization"):
    q: Dict[str, Any] = {"org_id": oid, "is_deleted": False}
    if branch: q["branch"] = branch
    if status: q["status"] = status
    staff_list = await db.staff.find(q, {"_id": 0}).to_list(5000)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        import csv
        manifest = io.StringIO()
        w = csv.writer(manifest)
        w.writerow(["id","staff_code","full_name","branch","status","phone","email","joining_date",
                    "inactive_date","class_assigned","monthly_salary","aadhaar_no","pan_no","bank_name","account_no","ifsc_code"])
        for s in staff_list:
            w.writerow([s.get("id"), s.get("staff_code"), s.get("full_name"), s.get("branch"), s.get("status"),
                        s.get("phone"), s.get("email"), s.get("joining_date"), s.get("inactive_date"),
                        s.get("class_assigned"), s.get("monthly_salary"), s.get("aadhaar_no"),
                        s.get("pan_no"), s.get("bank_name"), s.get("account_no"), s.get("ifsc_code")])
        zf.writestr("staff_manifest.csv", manifest.getvalue())
        for s in staff_list:
            sid = s["id"]
            folder = f"{s.get('branch','Head')}/{s.get('status','active')}/{s.get('full_name','staff')}_{sid[:8]}"
            photo_bytes = None
            files = await db.files.find({"staff_id": sid, "org_id": oid, "is_deleted": False}, {"_id": 0}).to_list(50)
            for f in files:
                try:
                    data, _ct = get_object(f["storage_path"])
                    if f["doc_type"] == "photo":
                        photo_bytes = data
                    name = f"{f['doc_type']}_{f.get('original_filename','file')}"
                    zf.writestr(f"{folder}/{name}", data)
                except Exception as e:
                    logger.error(f"Skip file {f['id']}: {e}")
            try:
                pdf = _staff_pdf_bytes(s, photo_bytes, org_name=org_name)
                zf.writestr(f"{folder}/_staff_details.pdf", pdf)
            except Exception as e:
                logger.error(f"PDF gen failed for {sid}: {e}")
    buf.seek(0)
    fname = f"vault_backup_{org_name.replace(' ','_')}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.zip"
    return StreamingResponse(buf, media_type="application/zip",
                             headers={"Content-Disposition": f'attachment; filename="{fname}"'})

@api.get("/backup/zip")
async def backup_zip(branch: Optional[str] = None, status: Optional[str] = None,
                     user: dict = Depends(require_perm("can_backup"))):
    org = await get_org_for_user(user)
    await log_activity(user, "download_backup", "backup")
    return await _build_backup_zip(user["org_id"], branch=branch, status=status, org_name=org.get("name", "org"))

# ============ SETTINGS ============
@api.get("/settings")
async def get_settings(user: dict = Depends(get_current_user)):
    return await get_settings_doc(user["org_id"])

@api.put("/settings")
async def update_settings(payload: SettingsIn, admin: dict = Depends(admin_only)):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(400, "Nothing to update")
    await get_settings_doc(admin["org_id"])
    await db.settings.update_one({"org_id": admin["org_id"]}, {"$set": update})
    await log_activity(admin, "update_settings", "settings")
    return await get_settings_doc(admin["org_id"])

@api.post("/settings/upload-image")
async def upload_settings_image(slot: str = Form(...), file: UploadFile = File(...),
                                admin: dict = Depends(admin_only)):
    if slot not in {"login_image", "school_logo"}:
        raise HTTPException(400, "Invalid slot")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "bin"
    if ext not in {"jpg", "jpeg", "png", "webp"}:
        raise HTTPException(400, "Only image files allowed")
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/{admin['org_id']}/branding/{slot}_{file_id}.{ext}"
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(400, "Max 8MB")
    result = put_object(path, data, file.content_type or "image/png")
    rec = {"id": file_id, "org_id": admin["org_id"], "staff_id": None, "doc_type": f"branding:{slot}",
           "storage_path": result["path"], "original_filename": file.filename,
           "content_type": file.content_type, "size": result.get("size", len(data)),
           "is_deleted": False, "created_at": _now_iso()}
    await db.files.insert_one(rec)
    field = "login_image_file_id" if slot == "login_image" else "school_logo_file_id"
    await get_settings_doc(admin["org_id"])
    await db.settings.update_one({"org_id": admin["org_id"]}, {"$set": {field: file_id}})
    rec.pop("_id", None)
    await log_activity(admin, f"upload_{slot}", "settings", file_id)
    return {"file_id": file_id, "field": field}

# ============ FORM CONFIG ============
@api.get("/form-config")
async def get_form_config(user: dict = Depends(get_current_user)):
    cfg = await db.form_config.find_one({"org_id": user["org_id"]}, {"_id": 0})
    if not cfg:
        cfg = {"org_id": user["org_id"], "fields": [], "docs": []}
    return cfg

@api.put("/form-config")
async def set_form_config(payload: FormConfig, admin: dict = Depends(admin_only)):
    doc = {"org_id": admin["org_id"], "fields": [f.model_dump() for f in payload.fields],
           "docs": [d.model_dump() for d in payload.docs], "updated_at": _now_iso()}
    await db.form_config.update_one({"org_id": admin["org_id"]}, {"$set": doc}, upsert=True)
    await log_activity(admin, "update_form_config", "config")
    doc.pop("_id", None)
    return doc

@api.post("/staff/{sid}/upload-extra")
async def upload_extra_doc(sid: str, slot_id: str = Form(...), file: UploadFile = File(...),
                           user: dict = Depends(require_perm("can_edit_staff"))):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    staff = await db.staff.find_one({"id": sid, "org_id": user["org_id"]})
    if not staff: raise HTTPException(404, "Staff not found")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "bin"
    if ext not in {"pdf", "jpg", "jpeg", "png", "webp"}:
        raise HTTPException(400, "Only PDF/JPG/PNG/WEBP allowed")
    file_id = str(uuid.uuid4())
    branch = staff.get("branch", "Head").lower().replace(" ", "_")
    status_folder = staff.get("status", "active")
    path = f"{APP_NAME}/{user['org_id']}/{branch}/{status_folder}/{sid}/extra_{slot_id}_{file_id}.{ext}"
    data = await file.read()
    if len(data) > 15 * 1024 * 1024:
        raise HTTPException(400, "File too large")
    result = put_object(path, data, file.content_type or "application/octet-stream")
    rec = {"id": file_id, "org_id": user["org_id"], "staff_id": sid, "doc_type": f"extra:{slot_id}",
           "storage_path": result["path"], "original_filename": file.filename,
           "content_type": file.content_type, "size": result.get("size", len(data)),
           "is_deleted": False, "created_at": _now_iso()}
    await db.files.insert_one(rec)
    await db.staff.update_one({"id": sid}, {"$set": {f"extra_docs.{slot_id}": file_id, "updated_at": _now_iso()}})
    rec.pop("_id", None)
    await log_activity(user, "upload_extra_doc", "staff", sid, f"{slot_id}:{file.filename or ''}")
    return rec

# ============ USERS (per org) ============
@api.get("/users")
async def list_users(user: dict = Depends(admin_only)):
    return await db.users.find({"org_id": user["org_id"]}, {"_id": 0, "password_hash": 0}).to_list(500)

@api.post("/users")
async def create_user(payload: UserCreate, admin: dict = Depends(admin_only)):
    org = await get_org_for_user(admin); await check_subscription(org, write_op=True)
    # user limit check
    cur_users = await db.users.count_documents({"org_id": admin["org_id"]})
    if cur_users >= int(org.get("user_limit", 10)):
        raise HTTPException(402, "User limit reached. Upgrade your plan.")
    email = payload.email.lower()
    if await db.users.find_one({"email": email, "org_id": admin["org_id"]}):
        raise HTTPException(400, "Email already exists in your organization")
    perms = (payload.permissions or UserPermissions()).model_dump()
    doc = {"id": str(uuid.uuid4()), "org_id": admin["org_id"],
           "email": email, "name": payload.name, "role": payload.role,
           "password_hash": hash_password(payload.password),
           "permissions": perms,
           "staff_id": payload.staff_id,
           "created_at": _now_iso()}
    await db.users.insert_one(doc)
    doc.pop("_id", None); doc.pop("password_hash", None)
    await log_activity(admin, "create_user", "user", doc["id"], email)
    return doc

@api.patch("/users/{uid}")
async def update_user(uid: str, payload: UserUpdate, admin: dict = Depends(admin_only)):
    update: Dict[str, Any] = {}
    if payload.name is not None: update["name"] = payload.name
    if payload.role is not None: update["role"] = payload.role
    if payload.permissions is not None: update["permissions"] = payload.permissions.model_dump()
    if payload.password: update["password_hash"] = hash_password(payload.password)
    if payload.staff_id is not None: update["staff_id"] = payload.staff_id
    if not update: raise HTTPException(400, "Nothing to update")
    res = await db.users.update_one({"id": uid, "org_id": admin["org_id"]}, {"$set": update})
    if res.matched_count == 0: raise HTTPException(404, "User not found")
    u = await db.users.find_one({"id": uid}, {"_id": 0, "password_hash": 0})
    await log_activity(admin, "update_user", "user", uid)
    return u

@api.delete("/users/{uid}")
async def delete_user(uid: str, admin: dict = Depends(admin_only)):
    if admin["id"] == uid: raise HTTPException(400, "Cannot delete yourself")
    res = await db.users.delete_one({"id": uid, "org_id": admin["org_id"]})
    if res.deleted_count == 0: raise HTTPException(404, "User not found")
    await log_activity(admin, "delete_user", "user", uid)
    return {"ok": True}

# ============ ATTENDANCE ============
@api.get("/attendance/settings")
async def get_attendance_settings(user: dict = Depends(get_current_user)):
    s = await db.attendance_settings.find_one({"org_id": user["org_id"]}, {"_id": 0})
    if not s:
        s = AttendanceSettingsIn().model_dump()
        s["org_id"] = user["org_id"]
    return s

@api.put("/attendance/settings")
async def update_attendance_settings(payload: AttendanceSettingsIn, admin: dict = Depends(admin_only)):
    doc = payload.model_dump()
    doc["org_id"] = admin["org_id"]
    doc["updated_at"] = _now_iso()
    await db.attendance_settings.update_one({"org_id": admin["org_id"]}, {"$set": doc}, upsert=True)
    return doc

@api.post("/attendance/register-face")
async def register_face(payload: FaceRegisterIn, admin: dict = Depends(admin_only)):
    staff = await db.staff.find_one({"id": payload.staff_id, "org_id": admin["org_id"]})
    if not staff: raise HTTPException(404, "Staff not found")
    if not payload.descriptor or len(payload.descriptor) < 64:
        raise HTTPException(400, "Invalid face descriptor")
    await db.face_descriptors.update_one(
        {"staff_id": payload.staff_id, "org_id": admin["org_id"]},
        {"$set": {"staff_id": payload.staff_id, "org_id": admin["org_id"],
                  "descriptor": payload.descriptor, "registered_at": _now_iso()}},
        upsert=True,
    )
    await log_activity(admin, "register_face", "staff", payload.staff_id)
    return {"ok": True}

@api.get("/attendance/face/{staff_id}")
async def get_face(staff_id: str, user: dict = Depends(get_current_user)):
    d = await db.face_descriptors.find_one({"staff_id": staff_id, "org_id": user["org_id"]}, {"_id": 0})
    return {"registered": bool(d)}

@api.post("/attendance/checkin")
async def attendance_checkin(payload: AttendanceCheckIn, user: dict = Depends(get_current_user)):
    org = await get_org_for_user(user); await check_subscription(org, write_op=True)
    # determine staff
    staff_id = user.get("staff_id")
    if not staff_id:
        st = await db.staff.find_one({"org_id": user["org_id"], "email": user.get("email","")})
        if st: staff_id = st["id"]
    if not staff_id:
        raise HTTPException(400, "No staff record linked to this user. Ask admin to link your account.")
    staff = await db.staff.find_one({"id": staff_id, "org_id": user["org_id"]})
    if not staff: raise HTTPException(404, "Staff record not found")
    settings = await db.attendance_settings.find_one({"org_id": user["org_id"]}, {"_id": 0})
    if not settings:
        raise HTTPException(400, "Attendance not configured by admin")
    if not settings.get("enabled", True):
        raise HTTPException(400, "Attendance disabled by admin")
    # location check (allow GPS accuracy buffer + 10m grace)
    dist_m = 0.0
    if settings.get("location_lat") is not None and settings.get("location_lng") is not None:
        dist_m = haversine_m(float(settings["location_lat"]), float(settings["location_lng"]),
                             float(payload.lat), float(payload.lng))
        allowed = float(settings.get("radius_meters", 100))
        accuracy = float(payload.accuracy or 0)
        # Buffer = GPS accuracy + 10m grace
        effective_allowed = allowed + max(0, accuracy) + 10
        if dist_m > effective_allowed:
            raise HTTPException(403, f"Location Not Valid — you are {int(dist_m)}m away (allowed {int(allowed)}m). Move closer to the office.")
    # face check
    face = await db.face_descriptors.find_one({"staff_id": staff_id, "org_id": user["org_id"]})
    if not face:
        raise HTTPException(400, "Face Not Match — your face is not registered. Ask admin to register it.")
    fd = euclidean(face["descriptor"], payload.face_descriptor)
    if fd > FACE_MATCH_THRESHOLD:
        raise HTTPException(403, f"Face Not Match (similarity Δ {fd:.3f}). Try again with good lighting.")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    now_dt = datetime.now(timezone.utc)
    local = now_dt.strftime("%H:%M")

    kind = (payload.kind or "in").lower()
    existing = await db.attendance.find_one({"org_id": user["org_id"], "staff_id": staff_id, "date": today})

    if kind == "in":
        if existing and existing.get("checkin_time"):
            raise HTTPException(400, "Attendance already marked in today")
        # status by time
        status = "absent"
        if _le_time(local, settings.get("present_until", "09:30")):
            status = "present"
        elif _le_time(local, settings.get("short_leave_until", "10:30")):
            status = "short_leave"
        elif _le_time(local, settings.get("half_day_until", "13:00")):
            status = "half_day"
        elif _le_time(local, settings.get("absent_after", "14:00") or "23:59"):
            status = "late"
        else:
            status = "absent"
        rec = {
            "id": str(uuid.uuid4()), "org_id": user["org_id"],
            "staff_id": staff_id, "staff_name": staff.get("full_name"),
            "date": today, "checkin_time": _now_iso(), "checkin_local": local,
            "lat": payload.lat, "lng": payload.lng, "accuracy": payload.accuracy,
            "face_distance": round(fd, 4), "status": status,
            "by_user_id": user["id"],
            "checkout_time": None, "checkout_local": None,
            "out_status": None, "remark": None,
            "distance_m": int(dist_m),
        }
        await db.attendance.insert_one(rec)
        rec.pop("_id", None)
        await log_activity(user, "attendance_checkin", "attendance", rec["id"], f"{status} for {staff.get('full_name')}")
        # WebSocket notify admins
        await _notify_org(user["org_id"], {"type": "attendance.checkin", "staff_name": staff.get("full_name"),
                                            "status": status, "time": local, "record": rec})
        return rec

    if kind == "out":
        if not existing or not existing.get("checkin_time"):
            raise HTTPException(400, "No check-in for today. Mark IN first.")
        if existing.get("checkout_time"):
            raise HTTPException(400, "Check-out already marked")
        # compute out status by time
        out_status = "on_time"
        if _le_time(local, settings.get("out_half_day_before", "13:00") or "13:00"):
            out_status = "half_day_out"
        elif _le_time(local, settings.get("out_early_before", "16:00") or "16:00"):
            out_status = "early_out"
        elif _le_time(local, settings.get("out_on_time_after", "17:00") or "17:00"):
            out_status = "early_out"
        else:
            out_status = "on_time"
        upd = {"checkout_time": _now_iso(), "checkout_local": local,
               "out_lat": payload.lat, "out_lng": payload.lng,
               "out_face_distance": round(fd, 4), "out_status": out_status,
               "out_distance_m": int(dist_m)}
        await db.attendance.update_one({"id": existing["id"]}, {"$set": upd})
        upd_rec = await db.attendance.find_one({"id": existing["id"]}, {"_id": 0})
        await log_activity(user, "attendance_checkout", "attendance", existing["id"], f"out_{out_status} at {local}")
        await _notify_org(user["org_id"], {"type": "attendance.checkout", "staff_name": staff.get("full_name"),
                                            "out_status": out_status, "time": local, "record": upd_rec})
        return upd_rec

    if kind in ("break_start", "break_end"):
        if not existing or not existing.get("checkin_time"):
            raise HTTPException(400, "No check-in for today.")
        breaks = existing.get("breaks") or []
        if kind == "break_start":
            breaks.append({"start_time": _now_iso(), "start_local": local,
                           "start_lat": payload.lat, "start_lng": payload.lng,
                           "end_time": None, "end_local": None})
        else:
            if not breaks or breaks[-1].get("end_time"):
                raise HTTPException(400, "No active break to end")
            breaks[-1]["end_time"] = _now_iso()
            breaks[-1]["end_local"] = local
            breaks[-1]["end_lat"] = payload.lat
            breaks[-1]["end_lng"] = payload.lng
        await db.attendance.update_one({"id": existing["id"]}, {"$set": {"breaks": breaks}})
        await log_activity(user, f"attendance_{kind}", "attendance", existing["id"], local)
        await _notify_org(user["org_id"], {"type": f"attendance.{kind}", "staff_name": staff.get("full_name"),
                                            "time": local})
        return await db.attendance.find_one({"id": existing["id"]}, {"_id": 0})

    raise HTTPException(400, f"Unknown kind: {kind}")


def _le_time(t1: str, t2: str) -> bool:
    """Return True if HH:MM t1 <= t2."""
    try:
        return t1 <= t2
    except Exception:
        return False


# ============ WEBSOCKET (live notifications) ============
class _WSManager:
    def __init__(self):
        # org_id -> set of WebSocket
        self.conns: Dict[str, set] = {}
    async def connect(self, ws: WebSocket, org_id: str):
        await ws.accept()
        self.conns.setdefault(org_id, set()).add(ws)
    def disconnect(self, ws: WebSocket, org_id: str):
        if org_id in self.conns:
            self.conns[org_id].discard(ws)
    async def broadcast(self, org_id: str, message: dict):
        dead = []
        for ws in list(self.conns.get(org_id, set())):
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws, org_id)

ws_mgr = _WSManager()

async def _notify_org(org_id: str, message: dict):
    try:
        await ws_mgr.broadcast(org_id, message)
    except Exception:
        pass

@app.websocket("/api/ws/notify")
async def ws_notify(ws: WebSocket, token: Optional[str] = Query(None)):
    # auth via token
    if not token:
        await ws.close(code=1008); return
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except Exception:
        await ws.close(code=1008); return
    org_id = payload.get("org_id")
    if not org_id:
        await ws.close(code=1008); return
    await ws_mgr.connect(ws, org_id)
    try:
        while True:
            # keep alive — receive ping or any message
            msg = await ws.receive_text()
            if msg == "ping":
                await ws.send_text("pong")
    except WebSocketDisconnect:
        ws_mgr.disconnect(ws, org_id)
    except Exception:
        ws_mgr.disconnect(ws, org_id)


# ============ ADMIN: EDIT ATTENDANCE RECORD ============
class AttendanceEditIn(BaseModel):
    status: Optional[str] = None
    out_status: Optional[str] = None
    checkin_local: Optional[str] = None
    checkout_local: Optional[str] = None
    remark: Optional[str] = None

@api.patch("/attendance/record/{rid}")
async def edit_attendance(rid: str, payload: AttendanceEditIn, admin: dict = Depends(admin_only)):
    rec = await db.attendance.find_one({"id": rid, "org_id": admin["org_id"]})
    if not rec: raise HTTPException(404, "Record not found")
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    if upd:
        upd["edited_by"] = admin["id"]; upd["edited_at"] = _now_iso()
        await db.attendance.update_one({"id": rid}, {"$set": upd})
    return await db.attendance.find_one({"id": rid}, {"_id": 0})

class AttendanceManualIn(BaseModel):
    staff_id: str
    date: str          # YYYY-MM-DD
    status: str = "absent"
    checkin_local: Optional[str] = None
    checkout_local: Optional[str] = None
    out_status: Optional[str] = None
    remark: Optional[str] = None

@api.post("/attendance/manual")
async def manual_attendance(payload: AttendanceManualIn, admin: dict = Depends(admin_only)):
    staff = await db.staff.find_one({"id": payload.staff_id, "org_id": admin["org_id"]})
    if not staff: raise HTTPException(404, "Staff not found")
    existing = await db.attendance.find_one({"org_id": admin["org_id"], "staff_id": payload.staff_id, "date": payload.date})
    doc = {
        "org_id": admin["org_id"], "staff_id": payload.staff_id,
        "staff_name": staff.get("full_name"), "date": payload.date,
        "status": payload.status, "out_status": payload.out_status,
        "checkin_local": payload.checkin_local, "checkout_local": payload.checkout_local,
        "remark": payload.remark, "manual": True,
        "by_user_id": admin["id"], "updated_at": _now_iso(),
    }
    if existing:
        await db.attendance.update_one({"id": existing["id"]}, {"$set": doc})
        return await db.attendance.find_one({"id": existing["id"]}, {"_id": 0})
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = _now_iso()
    await db.attendance.insert_one(doc)
    doc.pop("_id", None)
    return doc


# ============ STAFF LOCATION TRACKING ============
class LocationPingIn(BaseModel):
    lat: float
    lng: float
    accuracy: Optional[float] = None
    inside_radius: Optional[bool] = None
    is_break: Optional[bool] = False

@api.post("/staff-location/ping")
async def location_ping(payload: LocationPingIn, user: dict = Depends(get_current_user)):
    staff_id = user.get("staff_id")
    if not staff_id:
        st = await db.staff.find_one({"org_id": user["org_id"], "email": user.get("email","")})
        if st: staff_id = st["id"]
    if not staff_id:
        return {"ok": False, "reason": "no staff link"}
    rec = {"org_id": user["org_id"], "staff_id": staff_id,
           "lat": payload.lat, "lng": payload.lng,
           "accuracy": payload.accuracy, "inside_radius": payload.inside_radius,
           "is_break": payload.is_break,
           "at": _now_iso()}
    await db.staff_location.update_one({"org_id": user["org_id"], "staff_id": staff_id},
                                        {"$set": rec}, upsert=True)
    await db.staff_location_history.insert_one({**rec, "id": str(uuid.uuid4())})
    # notify admins if outside radius (not break)
    if payload.inside_radius is False and not payload.is_break:
        await _notify_org(user["org_id"], {"type": "location.outside", "staff_id": staff_id,
                                            "at": rec["at"]})
    return {"ok": True}

@api.get("/staff-location/latest")
async def location_latest(admin: dict = Depends(admin_only)):
    items = await db.staff_location.find({"org_id": admin["org_id"]}, {"_id": 0}).to_list(500)
    # enrich with staff name
    for it in items:
        s = await db.staff.find_one({"id": it["staff_id"]}, {"_id": 0, "full_name": 1, "staff_code": 1, "branch": 1})
        if s:
            it["staff_name"] = s.get("full_name")
            it["staff_code"] = s.get("staff_code")
            it["branch"] = s.get("branch")
    return items

@api.get("/attendance/today")
async def attendance_today(user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    staff_id = user.get("staff_id")
    if not staff_id:
        st = await db.staff.find_one({"org_id": user["org_id"], "email": user.get("email","")})
        if st: staff_id = st["id"]
    if not staff_id:
        return {"marked": False, "linked": False}
    rec = await db.attendance.find_one({"org_id": user["org_id"], "staff_id": staff_id, "date": today}, {"_id": 0})
    return {"marked": bool(rec), "record": rec, "linked": True, "staff_id": staff_id}

@api.get("/attendance/records")
async def attendance_records(date: Optional[str] = None, staff_id: Optional[str] = None,
                             admin: dict = Depends(get_current_user)):
    if admin.get("role") != "admin" and not admin.get("permissions", {}).get("can_manage_attendance"):
        # staff can only see their own
        sid = admin.get("staff_id")
        if not sid:
            st = await db.staff.find_one({"org_id": admin["org_id"], "email": admin.get("email","")})
            if st: sid = st["id"]
        if not sid: return []
        staff_id = sid
    q: Dict[str, Any] = {"org_id": admin["org_id"]}
    if date: q["date"] = date
    if staff_id: q["staff_id"] = staff_id
    return await db.attendance.find(q, {"_id": 0}).sort("checkin_time", -1).to_list(2000)

# ============ STAFF SELF ============
@api.get("/me/staff-profile")
async def me_staff_profile(user: dict = Depends(get_current_user)):
    sid = user.get("staff_id")
    if not sid:
        st = await db.staff.find_one({"org_id": user["org_id"], "email": user.get("email","")})
        if st: sid = st["id"]
    if not sid:
        return {"linked": False}
    staff = await db.staff.find_one({"id": sid, "org_id": user["org_id"]}, {"_id": 0})
    if not staff: return {"linked": False}
    files = await db.files.find({"staff_id": sid, "org_id": user["org_id"], "is_deleted": False},
                                 {"_id": 0}).to_list(50)
    return {"linked": True, "staff": staff, "files": files}

@api.get("/me/attendance-summary")
async def me_attendance_summary(start: Optional[str] = None, end: Optional[str] = None,
                                 user: dict = Depends(get_current_user)):
    sid = user.get("staff_id")
    if not sid:
        st = await db.staff.find_one({"org_id": user["org_id"], "email": user.get("email","")})
        if st: sid = st["id"]
    if not sid: return {"linked": False}
    today = datetime.now(timezone.utc).date()
    if not start: start = today.replace(day=1).strftime("%Y-%m-%d")
    if not end: end = today.strftime("%Y-%m-%d")
    q = {"org_id": user["org_id"], "staff_id": sid, "date": {"$gte": start, "$lte": end}}
    records = await db.attendance.find(q, {"_id": 0}).sort("date", 1).to_list(500)
    tally = {"present": 0, "late": 0, "short_leave": 0, "half_day": 0, "absent": 0}
    for r in records:
        st_ = r.get("status") or "absent"
        if st_ in tally: tally[st_] += 1
    dates = _month_dates(start, end)
    marked = sum(tally.values())
    tally["leaves"] = max(0, len(dates) - marked)
    return {"linked": True, "records": records, "tally": tally, "start": start, "end": end, "total_days": len(dates)}

# ============ PAYMENT (Razorpay / PayU / Manual) ============
@api.get("/payment-config")
async def public_payment_options(user: dict = Depends(get_current_user)):
    """Active payment methods for the org's checkout."""
    cfg = await db.payment_config.find_one({"id": "default"}, {"_id": 0}) or {}
    return {
        "razorpay_enabled": bool(cfg.get("razorpay_enabled") and cfg.get("razorpay_key_id")),
        "razorpay_key_id": cfg.get("razorpay_key_id") if cfg.get("razorpay_enabled") else None,
        "payu_enabled": bool(cfg.get("payu_enabled") and cfg.get("payu_merchant_key")),
        "manual_enabled": cfg.get("manual_enabled", True),
    }

class PaymentInitIn(BaseModel):
    months: int = 1
    user_limit: Optional[int] = None
    storage_limit_gb: Optional[float] = None
    plan_id: Optional[str] = None
    method: str = "razorpay"  # razorpay | payu | manual

def _calculate_amount(plan: Optional[dict], months: int, user_limit: Optional[int], storage_gb: Optional[float]) -> float:
    if not plan: return 0.0
    base = float(plan.get("monthly_base_price", 0))
    inc_users = int(plan.get("included_users", 0))
    inc_gb = float(plan.get("included_storage_gb", 0))
    per_u = float(plan.get("per_extra_user_price", 0))
    per_g = float(plan.get("per_extra_gb_price", 0))
    u = user_limit if user_limit is not None else inc_users
    g = storage_gb if storage_gb is not None else inc_gb
    extra_u = max(0, u - inc_users)
    extra_g = max(0.0, g - inc_gb)
    monthly = base + extra_u * per_u + extra_g * per_g
    return round(monthly * max(1, months), 2)

@api.post("/payment/init")
async def payment_init(payload: PaymentInitIn, user: dict = Depends(get_current_user)):
    org = await get_org_for_user(user)
    plan = None
    if payload.plan_id:
        plan = await db.plans.find_one({"id": payload.plan_id}, {"_id": 0})
    elif org.get("plan_id"):
        plan = await db.plans.find_one({"id": org["plan_id"]}, {"_id": 0})
    amount = _calculate_amount(plan, payload.months, payload.user_limit, payload.storage_limit_gb)
    cfg = await db.payment_config.find_one({"id": "default"}, {"_id": 0}) or {}
    pay_id = str(uuid.uuid4())
    rec = {
        "id": pay_id, "org_id": user["org_id"],
        "method": payload.method, "amount": amount, "currency": "INR",
        "months": payload.months, "plan_id": payload.plan_id,
        "user_limit": payload.user_limit, "storage_limit_gb": payload.storage_limit_gb,
        "status": "pending", "created_at": _now_iso(),
        "by_user_id": user["id"],
    }
    await db.payments.insert_one(rec)
    rec.pop("_id", None)
    # For Razorpay/PayU we'd create real orders here when keys are configured.
    return {
        "payment_id": pay_id, "amount": amount, "currency": "INR",
        "method": payload.method,
        "razorpay_key_id": cfg.get("razorpay_key_id") if cfg.get("razorpay_enabled") else None,
        "manual_instructions": (cfg.get("manual_instructions") or
            "Contact PR TECH SRIJAN to activate manually. Reference your Payment ID and Organization Key.") if payload.method == "manual" else None,
    }

@api.post("/payment/{pid}/mark-success")
async def payment_mark_success(pid: str, user: dict = Depends(admin_only)):
    # MANUAL flow — admin can mark success after contacting support; super admin should ideally do this.
    rec = await db.payments.find_one({"id": pid, "org_id": user["org_id"]})
    if not rec: raise HTTPException(404, "Payment not found")
    if rec.get("status") == "success": return rec
    # set as 'awaiting_confirmation' - actual extension happens via super admin
    await db.payments.update_one({"id": pid}, {"$set": {"status": "awaiting_confirmation",
                                                          "updated_at": _now_iso()}})
    return await db.payments.find_one({"id": pid}, {"_id": 0})

@api.get("/payments")
async def list_my_payments(user: dict = Depends(admin_only)):
    return await db.payments.find({"org_id": user["org_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)

# ============ BRANCHES ============
@api.get("/branches")
async def list_branches(user: dict = Depends(get_current_user)):
    items = await db.branches.find({"org_id": user["org_id"]}, {"_id": 0}).sort("name", 1).to_list(500)
    if not items:
        # backfill from existing staff branch field
        names = await db.staff.distinct("branch", {"org_id": user["org_id"], "is_deleted": False})
        for n in [x for x in names if x]:
            await db.branches.update_one(
                {"org_id": user["org_id"], "name": n},
                {"$setOnInsert": {"id": str(uuid.uuid4()), "org_id": user["org_id"],
                                  "name": n, "address": "", "phone": "", "head": "",
                                  "is_active": True, "created_at": _now_iso()}},
                upsert=True)
        items = await db.branches.find({"org_id": user["org_id"]}, {"_id": 0}).sort("name", 1).to_list(500)
        if not items:
            # seed with Head
            await db.branches.insert_one({"id": str(uuid.uuid4()), "org_id": user["org_id"],
                "name": "Head", "address": "", "phone": "", "head": "",
                "is_active": True, "created_at": _now_iso()})
            items = await db.branches.find({"org_id": user["org_id"]}, {"_id": 0}).sort("name", 1).to_list(500)
    return items

@api.post("/branches")
async def create_branch(payload: BranchIn, admin: dict = Depends(admin_only)):
    name = (payload.name or "").strip()
    if not name: raise HTTPException(400, "Branch name required")
    exists = await db.branches.find_one({"org_id": admin["org_id"], "name": {"$regex": f"^{name}$", "$options": "i"}})
    if exists: raise HTTPException(400, "Branch already exists")
    doc = payload.model_dump()
    doc.update({"id": str(uuid.uuid4()), "org_id": admin["org_id"], "name": name,
                "created_at": _now_iso()})
    await db.branches.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(admin, "create_branch", "branch", doc["id"], name)
    return doc

@api.patch("/branches/{bid}")
async def update_branch(bid: str, payload: BranchIn, admin: dict = Depends(admin_only)):
    upd = {k: v for k, v in payload.model_dump().items() if v is not None}
    upd["updated_at"] = _now_iso()
    old = await db.branches.find_one({"id": bid, "org_id": admin["org_id"]})
    if not old: raise HTTPException(404, "Branch not found")
    res = await db.branches.update_one({"id": bid, "org_id": admin["org_id"]}, {"$set": upd})
    # if name changed, update staff records too
    if "name" in upd and upd["name"] != old.get("name"):
        await db.staff.update_many(
            {"org_id": admin["org_id"], "branch": old.get("name")},
            {"$set": {"branch": upd["name"]}})
    return await db.branches.find_one({"id": bid}, {"_id": 0})

@api.delete("/branches/{bid}")
async def delete_branch(bid: str, admin: dict = Depends(admin_only)):
    br = await db.branches.find_one({"id": bid, "org_id": admin["org_id"]})
    if not br: raise HTTPException(404, "Branch not found")
    used = await db.staff.count_documents({"org_id": admin["org_id"], "is_deleted": False, "branch": br["name"]})
    if used > 0:
        raise HTTPException(400, f"Cannot delete — {used} staff member(s) are assigned to this branch")
    await db.branches.delete_one({"id": bid})
    await log_activity(admin, "delete_branch", "branch", bid, br.get("name"))
    return {"ok": True}

# ============ ATTENDANCE REPORT ============
def _month_dates(start: str, end: str) -> List[str]:
    s = datetime.strptime(start, "%Y-%m-%d").date()
    e = datetime.strptime(end, "%Y-%m-%d").date()
    out = []
    cur = s
    while cur <= e:
        out.append(cur.strftime("%Y-%m-%d"))
        cur += timedelta(days=1)
    return out

@api.get("/attendance/report")
async def attendance_report(start: str, end: str, branch: Optional[str] = None,
                            user: dict = Depends(get_current_user)):
    """Summary per staff between [start, end]. Admin only or can_manage_attendance."""
    if user.get("role") != "admin" and not user.get("permissions", {}).get("can_manage_attendance"):
        raise HTTPException(403, "Permission denied")
    oid = user["org_id"]
    q_staff: Dict[str, Any] = {"org_id": oid, "is_deleted": False}
    if branch: q_staff["branch"] = branch
    staff_list = await db.staff.find(q_staff, {"_id": 0}).to_list(5000)
    staff_ids = [s["id"] for s in staff_list]
    q_att: Dict[str, Any] = {"org_id": oid, "staff_id": {"$in": staff_ids},
                              "date": {"$gte": start, "$lte": end}}
    records = await db.attendance.find(q_att, {"_id": 0}).to_list(50000)
    # tally
    by_staff: Dict[str, Dict[str, Any]] = {}
    for s in staff_list:
        by_staff[s["id"]] = {
            "staff_id": s["id"], "staff_code": s.get("staff_code"),
            "staff_name": s.get("full_name"), "branch": s.get("branch"),
            "present": 0, "late": 0, "short_leave": 0, "half_day": 0, "absent": 0,
        }
    for r in records:
        sid = r.get("staff_id")
        st = r.get("status") or "absent"
        if sid in by_staff and st in by_staff[sid]:
            by_staff[sid][st] += 1
    all_dates = _month_dates(start, end)
    total_days = len(all_dates)
    rows = []
    for s in staff_list:
        b = by_staff[s["id"]]
        marked = b["present"] + b["late"] + b["short_leave"] + b["half_day"] + b["absent"]
        b["leaves"] = max(0, total_days - marked)
        rows.append(b)
    return {"rows": rows, "total_days": total_days, "start": start, "end": end}

@api.get("/attendance/staff-month")
async def attendance_staff_month(staff_id: str, start: str, end: str,
                                  user: dict = Depends(get_current_user)):
    # Admin OR own record
    is_admin = user.get("role") == "admin" or user.get("permissions", {}).get("can_manage_attendance")
    if not is_admin:
        own = user.get("staff_id") or ""
        if own != staff_id:
            raise HTTPException(403, "Permission denied")
    q = {"org_id": user["org_id"], "staff_id": staff_id,
         "date": {"$gte": start, "$lte": end}}
    records = await db.attendance.find(q, {"_id": 0}).sort("date", 1).to_list(2000)
    return {"records": records, "dates": _month_dates(start, end)}

@api.get("/attendance/report.xlsx")
async def attendance_report_xlsx(start: str, end: str, branch: Optional[str] = None,
                                  request: Request = None,
                                  authorization: Optional[str] = Header(None),
                                  auth: Optional[str] = Query(None)):
    # auth (allow query token for direct download)
    token = None
    if request is not None:
        token = request.cookies.get("access_token")
    if not token and authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
    if not token and auth: token = auth
    if not token: raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except Exception:
        raise HTTPException(401, "Invalid token")
    if payload.get("type") != "access":
        raise HTTPException(401, "Invalid token type")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
    if not user: raise HTTPException(401, "User not found")
    if user.get("role") != "admin" and not user.get("permissions", {}).get("can_manage_attendance"):
        raise HTTPException(403, "Permission denied")
    oid = user["org_id"]
    q_staff: Dict[str, Any] = {"org_id": oid, "is_deleted": False}
    if branch: q_staff["branch"] = branch
    staff_list = await db.staff.find(q_staff, {"_id": 0}).sort("full_name", 1).to_list(5000)
    staff_ids = [s["id"] for s in staff_list]
    q_att: Dict[str, Any] = {"org_id": oid, "staff_id": {"$in": staff_ids},
                              "date": {"$gte": start, "$lte": end}}
    records = await db.attendance.find(q_att, {"_id": 0}).to_list(50000)
    all_dates = _month_dates(start, end)
    # build status map
    smap: Dict[str, Dict[str, str]] = {}
    for r in records:
        smap.setdefault(r["staff_id"], {})[r["date"]] = (r.get("status") or "absent")[:1].upper()
    # write xlsx
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    wb = Workbook()
    # Sheet 1: Summary
    ws = wb.active
    ws.title = "Summary"
    headers = ["Staff Code", "Staff Name", "Branch", "Present", "Late", "Short Leave",
               "Half Day", "Absent", "Leaves/Unmarked", "Total Days"]
    ws.append(headers)
    for c in range(1, len(headers)+1):
        ws.cell(row=1, column=c).font = Font(bold=True, color="FFFFFF")
        ws.cell(row=1, column=c).fill = PatternFill("solid", fgColor="1A3C5A")
    total_days = len(all_dates)
    for s in staff_list:
        b = {"present":0,"late":0,"short_leave":0,"half_day":0,"absent":0}
        for r in records:
            if r["staff_id"] == s["id"] and r.get("status") in b:
                b[r["status"]] += 1
        marked = sum(b.values())
        leaves = max(0, total_days - marked)
        ws.append([s.get("staff_code",""), s.get("full_name",""), s.get("branch",""),
                   b["present"], b["late"], b["short_leave"], b["half_day"], b["absent"],
                   leaves, total_days])
    for col in ws.columns:
        max_len = max((len(str(c.value)) for c in col if c.value is not None), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(12, max_len + 2), 30)
    # Sheet 2: Detail (date x staff matrix)
    ws2 = wb.create_sheet("Detail")
    ws2.append(["Staff Code", "Staff Name", "Branch"] + all_dates)
    for c in range(1, 4 + len(all_dates)):
        ws2.cell(row=1, column=c).font = Font(bold=True, color="FFFFFF")
        ws2.cell(row=1, column=c).fill = PatternFill("solid", fgColor="1A3C5A")
        ws2.cell(row=1, column=c).alignment = Alignment(horizontal="center")
    for s in staff_list:
        row = [s.get("staff_code",""), s.get("full_name",""), s.get("branch","")]
        st_map = smap.get(s["id"], {})
        for d in all_dates:
            row.append(st_map.get(d, "-"))
        ws2.append(row)
    ws2.column_dimensions["A"].width = 14
    ws2.column_dimensions["B"].width = 24
    ws2.column_dimensions["C"].width = 14
    buf = io.BytesIO()
    wb.save(buf); buf.seek(0)
    fname = f"attendance_{start}_to_{end}.xlsx"
    return StreamingResponse(buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'})

# ============ UPI PAYMENT REQUEST FLOW ============
@api.post("/super-admin/upload-upi-qr")
async def sa_upload_upi_qr(file: UploadFile = File(...), sa: dict = Depends(get_current_super_admin)):
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "png"
    if ext not in {"jpg","jpeg","png","webp"}:
        raise HTTPException(400, "Only image files allowed")
    file_id = str(uuid.uuid4())
    path = f"{APP_NAME}/_super/upi_qr_{file_id}.{ext}"
    data = await file.read()
    if len(data) > 4 * 1024 * 1024:
        raise HTTPException(400, "Max 4MB")
    result = put_object(path, data, file.content_type or "image/png")
    rec = {"id": file_id, "org_id": None, "staff_id": None, "doc_type": "branding:upi_qr",
           "storage_path": result["path"], "original_filename": file.filename,
           "content_type": file.content_type, "size": result.get("size", len(data)),
           "is_deleted": False, "created_at": _now_iso()}
    await db.files.insert_one(rec)
    await db.payment_config.update_one({"id": "default"},
        {"$set": {"upi_qr_file_id": file_id, "updated_at": _now_iso()}}, upsert=True)
    return {"file_id": file_id}

@api.get("/payment-config-public")
async def payment_config_public(user: dict = Depends(get_current_user)):
    """Org users can fetch UPI details for showing QR + form."""
    cfg = await db.payment_config.find_one({"id": "default"}, {"_id": 0}) or {}
    return {
        "razorpay_enabled": bool(cfg.get("razorpay_enabled") and cfg.get("razorpay_key_id")),
        "razorpay_key_id": cfg.get("razorpay_key_id") if cfg.get("razorpay_enabled") else None,
        "payu_enabled": bool(cfg.get("payu_enabled") and cfg.get("payu_merchant_key")),
        "manual_enabled": cfg.get("manual_enabled", True),
        "upi_enabled": bool(cfg.get("upi_enabled") and cfg.get("upi_id")),
        "upi_id": cfg.get("upi_id") if cfg.get("upi_enabled") else None,
        "upi_payee_name": cfg.get("upi_payee_name") if cfg.get("upi_enabled") else None,
        "upi_qr_file_id": cfg.get("upi_qr_file_id") if cfg.get("upi_enabled") else None,
        "upi_instructions": cfg.get("upi_instructions") if cfg.get("upi_enabled") else None,
    }

@api.post("/payment/upi-request")
async def upi_request(payload: UPIPaymentRequestIn, user: dict = Depends(get_current_user)):
    org = await get_org_for_user(user)
    pay_id = str(uuid.uuid4())
    rec = {
        "id": pay_id, "org_id": user["org_id"],
        "method": "upi", "amount": float(payload.amount or 0), "currency": "INR",
        "months": payload.months, "plan_id": payload.plan_id,
        "user_limit": payload.user_limit, "storage_limit_gb": payload.storage_limit_gb,
        "transaction_id": payload.transaction_id, "paid_on": payload.paid_on,
        "contact_number": payload.contact_number, "notes": payload.notes,
        "org_name": org.get("name"), "org_key": org.get("unique_key"),
        "status": "pending_verification", "created_at": _now_iso(),
        "by_user_id": user["id"],
    }
    await db.payments.insert_one(rec)
    rec.pop("_id", None)
    await log_activity(user, "upi_payment_request", "payment", pay_id, f"₹{payload.amount} TXN:{payload.transaction_id}")
    return rec

@api.get("/super-admin/payment-requests")
async def sa_list_payment_requests(status: Optional[str] = None,
                                    sa: dict = Depends(get_current_super_admin)):
    q: Dict[str, Any] = {"method": "upi"}
    if status: q["status"] = status
    items = await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    # enrich with org name
    for it in items:
        if not it.get("org_name"):
            o = await db.organizations.find_one({"id": it.get("org_id")}, {"_id": 0, "name": 1, "unique_key": 1})
            it["org_name"] = (o or {}).get("name")
            it["org_key"] = (o or {}).get("unique_key")
    return items

@api.post("/super-admin/payment-requests/{pid}/approve")
async def sa_approve_payment(pid: str, payload: PaymentApproveIn,
                              sa: dict = Depends(get_current_super_admin)):
    rec = await db.payments.find_one({"id": pid})
    if not rec: raise HTTPException(404, "Payment not found")
    if rec.get("status") == "success": return rec
    months = payload.extend_months or rec.get("months") or 1
    oid = rec["org_id"]
    org = await db.organizations.find_one({"id": oid})
    if not org: raise HTTPException(404, "Org not found")
    base = datetime.now(timezone.utc)
    end = org.get("subscription_end")
    if end:
        try:
            cur = datetime.fromisoformat(end.replace("Z", "+00:00"))
            if cur > base: base = cur
        except Exception: pass
    new_end = (base + timedelta(days=30 * max(1, months))).isoformat()
    upd: Dict[str, Any] = {"subscription_end": new_end, "status": "active",
                            "updated_at": _now_iso()}
    if payload.user_limit is not None: upd["user_limit"] = payload.user_limit
    if payload.storage_limit_gb is not None:
        upd["storage_limit_gb"] = payload.storage_limit_gb
        upd["storage_limit_bytes"] = int(payload.storage_limit_gb * 1024**3)
    await db.organizations.update_one({"id": oid}, {"$set": upd})
    await db.payments.update_one({"id": pid}, {"$set": {
        "status": "success", "approved_at": _now_iso(),
        "approved_by": sa["id"], "approval_notes": payload.notes,
    }})
    return await db.payments.find_one({"id": pid}, {"_id": 0})

@api.post("/super-admin/payment-requests/{pid}/reject")
async def sa_reject_payment(pid: str, payload: PaymentApproveIn,
                             sa: dict = Depends(get_current_super_admin)):
    rec = await db.payments.find_one({"id": pid})
    if not rec: raise HTTPException(404, "Payment not found")
    await db.payments.update_one({"id": pid}, {"$set": {
        "status": "rejected", "rejected_at": _now_iso(),
        "approved_by": sa["id"], "approval_notes": payload.notes,
    }})
    return await db.payments.find_one({"id": pid}, {"_id": 0})

# ============ STARTUP MIGRATION ============
async def _ensure_indexes():
    await db.organizations.create_index("id", unique=True)
    await db.organizations.create_index("unique_key", unique=True)
    await db.users.create_index([("email", 1), ("org_id", 1)], unique=True)
    await db.users.create_index("id", unique=True)
    await db.staff.create_index("id", unique=True)
    await db.staff.create_index([("org_id", 1), ("is_deleted", 1)])
    await db.files.create_index("id", unique=True)
    await db.files.create_index([("org_id", 1), ("staff_id", 1)])
    await db.issued_docs.create_index("id", unique=True)
    await db.activity.create_index([("org_id", 1), ("at", -1)])
    await db.settings.create_index("org_id", unique=True)
    await db.form_config.create_index("org_id", unique=True)
    await db.plans.create_index("id", unique=True)
    await db.payments.create_index("id", unique=True)
    await db.attendance.create_index([("org_id", 1), ("staff_id", 1), ("date", 1)])
    await db.attendance_settings.create_index("org_id", unique=True)
    await db.face_descriptors.create_index([("org_id", 1), ("staff_id", 1)], unique=True)
    await db.super_admins.create_index("email", unique=True)
    await db.branches.create_index([("org_id", 1), ("name", 1)])
    # username sparse index for staff logins
    try:
        await db.users.create_index([("username", 1), ("org_id", 1)], sparse=True)
    except Exception:
        pass

async def _seed_super_admin():
    existing = await db.super_admins.find_one({"email": SUPER_ADMIN_EMAIL})
    if not existing:
        await db.super_admins.insert_one({
            "id": str(uuid.uuid4()), "email": SUPER_ADMIN_EMAIL,
            "name": "PR TECH SRIJAN Owner",
            "password_hash": hash_password(SUPER_ADMIN_PASSWORD),
            "created_at": _now_iso(),
        })

async def _seed_default_plans():
    if await db.plans.count_documents({}) > 0:
        return
    plans = [
        {"id": str(uuid.uuid4()), "name": "Starter", "description": "Small schools / clinics",
         "monthly_base_price": 499.0, "included_users": 5, "included_storage_gb": 2.0,
         "per_extra_user_price": 50.0, "per_extra_gb_price": 10.0,
         "is_active": True, "is_featured": False, "sort_order": 1,
         "created_at": _now_iso()},
        {"id": str(uuid.uuid4()), "name": "Standard", "description": "Most popular - growing organizations",
         "monthly_base_price": 999.0, "included_users": 10, "included_storage_gb": 5.0,
         "per_extra_user_price": 50.0, "per_extra_gb_price": 10.0,
         "is_active": True, "is_featured": True, "sort_order": 2,
         "created_at": _now_iso()},
        {"id": str(uuid.uuid4()), "name": "Premium", "description": "Large institutions & multi-branch",
         "monthly_base_price": 2499.0, "included_users": 30, "included_storage_gb": 20.0,
         "per_extra_user_price": 40.0, "per_extra_gb_price": 8.0,
         "is_active": True, "is_featured": False, "sort_order": 3,
         "created_at": _now_iso()},
    ]
    await db.plans.insert_many(plans)

async def _migrate_legacy_to_demo_org():
    """If existing collections have docs without org_id, attach them to a 'demo' Gardenia org."""
    # check if any user has no org_id
    needs = await db.users.find_one({"org_id": {"$exists": False}})
    needs_staff = await db.staff.find_one({"org_id": {"$exists": False}})
    needs_files = await db.files.find_one({"org_id": {"$exists": False}})
    if not (needs or needs_staff or needs_files):
        # also ensure at least one org exists; if not, create demo
        if await db.organizations.count_documents({}) == 0:
            pass
        else:
            return
    # find or create demo org
    demo = await db.organizations.find_one({"unique_key": "GARDENIA"})
    if not demo:
        # try by name
        demo = await db.organizations.find_one({"name": "Gardenia Public School"})
    if not demo:
        oid = str(uuid.uuid4())
        # try to use existing settings school name if present
        existing_settings = await db.settings.find_one({"id": "default"})
        school_name = (existing_settings or {}).get("school_name", "Gardenia Public School")
        storage_bytes = 5 * 1024**3
        demo = {
            "id": oid, "unique_key": "GARDENIA", "name": school_name,
            "contact_email": ADMIN_EMAIL, "contact_phone": "", "address": "",
            "status": "active", "plan_id": None,
            "user_limit": 10, "storage_limit_gb": 5.0, "storage_limit_bytes": storage_bytes,
            "current_user_count": 0, "current_storage_bytes": 0, "current_staff_count": 0,
            "subscription_start": _now_iso(),
            "subscription_end": (datetime.now(timezone.utc) + timedelta(days=365 * 5)).isoformat(),
            "notes": "Demo/Legacy organization", "is_demo": True,
            "created_at": _now_iso(), "updated_at": _now_iso(),
        }
        await db.organizations.insert_one(demo)
    oid = demo["id"]
    # backfill
    await db.users.update_many({"org_id": {"$exists": False}}, {"$set": {"org_id": oid}})
    await db.staff.update_many({"org_id": {"$exists": False}}, {"$set": {"org_id": oid}})
    await db.files.update_many({"org_id": {"$exists": False}}, {"$set": {"org_id": oid}})
    await db.activity.update_many({"org_id": {"$exists": False}}, {"$set": {"org_id": oid}})
    await db.issued_docs.update_many({"org_id": {"$exists": False}}, {"$set": {"org_id": oid}})
    # settings: move legacy "default" to per-org
    legacy_settings = await db.settings.find_one({"id": "default"})
    if legacy_settings and not legacy_settings.get("org_id"):
        legacy_settings["org_id"] = oid
        legacy_settings.pop("_id", None)
        existing = await db.settings.find_one({"org_id": oid})
        if not existing:
            await db.settings.insert_one(legacy_settings)
        else:
            await db.settings.update_one({"org_id": oid}, {"$set": {k: v for k, v in legacy_settings.items() if k != "id"}})
        # do not delete legacy doc to remain safe
        await db.settings.update_one({"id": "default"}, {"$set": {"org_id": oid}})
    # form_config likewise
    legacy_form = await db.form_config.find_one({"id": "default"})
    if legacy_form and not legacy_form.get("org_id"):
        await db.form_config.update_one({"id": "default"}, {"$set": {"org_id": oid}})

@app.on_event("startup")
async def on_start():
    await _ensure_indexes()
    init_storage()
    await _seed_super_admin()
    await _seed_default_plans()
    await _migrate_legacy_to_demo_org()
    # ensure demo admin user still exists with default password
    demo_org = await db.organizations.find_one({"unique_key": "GARDENIA"})
    if demo_org:
        existing = await db.users.find_one({"email": ADMIN_EMAIL, "org_id": demo_org["id"]})
        if not existing:
            await db.users.insert_one({"id": str(uuid.uuid4()), "org_id": demo_org["id"],
                "email": ADMIN_EMAIL, "name": "Administrator", "role": "admin",
                "password_hash": hash_password(ADMIN_PASSWORD),
                "permissions": UserPermissions(can_manage_users=True, can_delete_staff=True,
                    can_backup=True, can_restore=True, can_issue_docs=True, can_view_activity=True,
                    can_manage_attendance=True).model_dump(),
                "created_at": _now_iso()})
        elif not verify_password(ADMIN_PASSWORD, existing.get("password_hash", "")):
            await db.users.update_one({"id": existing["id"]},
                {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}})

@app.on_event("shutdown")
async def shutdown_db_client(): client.close()

app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True,
                   allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
                   allow_methods=["*"], allow_headers=["*"])
