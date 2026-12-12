# -*- coding: utf-8 -*-
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
import jwt
import secrets
import uuid
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional

mongo_url = os.environ['MONGO_URL'].strip()
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://localhost:3003",
        "http://localhost:5173",
        "https://neuralearn-frontend-m0q3.onrender.com",
    ] + ([os.environ.get("FRONTEND_URL")] if os.environ.get("FRONTEND_URL") else []),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_router = APIRouter(prefix="/api")
JWT_ALGORITHM = "HS256"


def get_jwt_secret():
    return os.environ["JWT_SECRET"]


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id, "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def set_auth_cookies(response: Response, access_token: str, refresh_token: str):
    is_prod = os.environ.get("ENV", "development") == "production"
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=is_prod, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=is_prod, samesite="lax", max_age=604800, path="/")


def user_response(user: dict) -> dict:
    u = {k: v for k, v in user.items() if k != "password_hash"}
    if "_id" in u and not isinstance(u["_id"], str):
        u["_id"] = str(u["_id"])
    u["id"] = u.pop("_id", u.get("id", ""))
    for key in ["created_at", "updated_at"]:
        if key in u and isinstance(u[key], datetime):
            u[key] = u[key].isoformat()
    return u


# ============ MODELS (single definition — no duplicates) ============

class LearningProfile(BaseModel):
    preferred_language: str = "english"
    learning_style: str = "visual"
    explanation_style: str = "conceptual"
    session_length_preference: int = 15
    revision_frequency: str = "daily"
    reading_speed_wpm: float = 150.0
    avg_quiz_accuracy: float = 0.0
    hint_usage_rate: float = 0.0
    completion_rate: float = 0.0
    confidence_level: str = "medium"
    persistence_score: float = 0.5
    attention_span_score: float = 0.7
    engagement_score: float = 0.5
    strong_subjects: List[str] = Field(default_factory=list)
    weak_subjects: List[str] = Field(default_factory=list)
    content_complexity: str = "medium"
    max_cognitive_load: float = 0.7
    struggle_threshold: int = 3


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    disability_type: Optional[str] = None
    grade_level: Optional[str] = None
    learning_style: Optional[str] = None
    avatar: Optional[str] = None
    onboarding_complete: Optional[bool] = None
    daily_goal_minutes: Optional[int] = None
    subjects: Optional[List[str]] = None
    learning_profile: Optional[dict] = None
    onboarding_data: Optional[dict] = None


class UpdateSettingsRequest(BaseModel):
    high_contrast: Optional[bool] = None
    font_size: Optional[str] = None
    reduce_motion: Optional[bool] = None
    haptic_intensity: Optional[str] = None
    soundscape_volume: Optional[int] = None
    tts_language: Optional[str] = None
    input_channels: Optional[dict] = None
    federated_sharing: Optional[bool] = None


class TranslateLessonRequest(BaseModel):
    lesson_id: str
    language_code: str  # e.g. "hi", "ta", "te"


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "student"
    disability_type: str = "prefer_not_to_say"
    grade_level: str = "class_1"
    learning_style: str = "visual"
    avatar: str = "owl"
    school_name: Optional[str] = None
    assigned_classes: Optional[List[str]] = None
    subject_specialization: Optional[str] = None
    children_grades: Optional[List[str]] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


class SubmitQuizRequest(BaseModel):
    lesson_id: str
    answers: dict
    time_spent_seconds: int = 0
    dynamic_metrics: Optional[dict] = None


class AITutorRequest(BaseModel):
    message: str
    lesson_context: Optional[str] = ""
    emotion_state: Optional[str] = "neutral"
    grade_level: Optional[str] = "class_5"
    disability_type: Optional[str] = "prefer_not_to_say"
    history: Optional[list] = []
    learning_profile: Optional[dict] = None


class TutorRequest(BaseModel):
    question: str
    lesson_title: Optional[str] = None
    lesson_subject: Optional[str] = None
    grade_level: Optional[str] = None
    disability_type: Optional[str] = None
    image_base64: Optional[str] = None
    image_mime: Optional[str] = None


class LinkChildRequest(BaseModel):
    child_code: str


# ============ ACHIEVEMENT ENGINE ============

ACHIEVEMENT_DEFINITIONS = [
    {"id": "first_lesson", "label": "First Lesson!", "emoji": "🎉", "desc": "Completed your first lesson"},
    {"id": "perfect_score", "label": "Perfect Score!", "emoji": "💯", "desc": "Scored 100% on a quiz"},
    {"id": "streak_3", "label": "3-Day Streak", "emoji": "🔥", "desc": "Studied 3 days in a row"},
    {"id": "streak_7", "label": "7-Day Streak", "emoji": "🏆", "desc": "Studied 7 days in a row"},
    {"id": "streak_30", "label": "30-Day Streak", "emoji": "👑", "desc": "Studied 30 days in a row"},
    {"id": "speed_learner", "label": "Speed Learner", "emoji": "⚡", "desc": "Completed a quiz in under 60 seconds"},
    {"id": "knowledge_seeker", "label": "Knowledge Seeker", "emoji": "📚", "desc": "Completed 5 lessons"},
    {"id": "master_mind", "label": "Master Mind", "emoji": "🧠", "desc": "Completed 10 lessons"},
    {"id": "no_hints", "label": "Independent Thinker", "emoji": "💡", "desc": "Scored 80%+ without any hints"},
    {"id": "comeback_kid", "label": "Comeback Kid", "emoji": "💪", "desc": "Improved score after a low attempt"},
]


async def award_achievements(user_id: str, score: int, streak: int, time_spent: int, hints: int, session_count: int, prev_score: int = 0):
    """Check and award new achievements after quiz completion."""
    user_doc = await db.users.find_one({"_id": ObjectId(user_id)}, {"achievements": 1})
    existing = set(user_doc.get("achievements", []))
    new_achievements = []

    if "first_lesson" not in existing and session_count >= 1:
        new_achievements.append("first_lesson")
    if "perfect_score" not in existing and score == 100:
        new_achievements.append("perfect_score")
    if "streak_3" not in existing and streak >= 3:
        new_achievements.append("streak_3")
    if "streak_7" not in existing and streak >= 7:
        new_achievements.append("streak_7")
    if "streak_30" not in existing and streak >= 30:
        new_achievements.append("streak_30")
    if "speed_learner" not in existing and time_spent > 0 and time_spent < 60:
        new_achievements.append("speed_learner")
    if "knowledge_seeker" not in existing and session_count >= 5:
        new_achievements.append("knowledge_seeker")
    if "master_mind" not in existing and session_count >= 10:
        new_achievements.append("master_mind")
    if "no_hints" not in existing and score >= 80 and hints == 0:
        new_achievements.append("no_hints")
    if "comeback_kid" not in existing and prev_score > 0 and score > prev_score and prev_score < 50:
        new_achievements.append("comeback_kid")

    if new_achievements:
        await db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$addToSet": {"achievements": {"$each": new_achievements}}}
        )

    return new_achievements


# ============ DISABILITY AUTO-CONFIG ============

def get_automatic_disability_settings(disability_type: str) -> dict:
    settings = {
        "tts_enabled": False, "voice_nav_enabled": False, "high_contrast": False,
        "huge_focus_indicators": False, "dyslexia_font": False, "increased_spacing": False,
        "keyword_highlighting": False, "captions_enabled": False, "visual_feedback_only": False,
        "step_by_step_mode": False, "reduced_distractions": False, "large_touch_targets": False,
        "keyboard_nav_priority": False, "text_only_ai": False, "learning_style": "visual"
    }
    if disability_type == "visual":
        settings.update({"tts_enabled": True, "voice_nav_enabled": True, "high_contrast": True, "huge_focus_indicators": True, "learning_style": "audio"})
    elif disability_type == "dyslexia":
        settings.update({"dyslexia_font": True, "increased_spacing": True, "keyword_highlighting": True, "tts_enabled": True, "learning_style": "reading"})
    elif disability_type == "hearing":
        settings.update({"captions_enabled": True, "visual_feedback_only": True, "learning_style": "visual"})
    elif disability_type == "cognitive":
        settings.update({"step_by_step_mode": True, "reduced_distractions": True, "learning_style": "interactive"})
    elif disability_type == "motor":
        settings.update({"large_touch_targets": True, "keyboard_nav_priority": True, "voice_nav_enabled": True, "learning_style": "interactive"})
    elif disability_type == "speech":
        settings.update({"text_only_ai": True, "learning_style": "reading"})
    elif disability_type == "multiple":
        settings.update({"tts_enabled": True, "captions_enabled": True, "step_by_step_mode": True, "large_touch_targets": True})
    return settings


# ============ AUTH ROUTES ============

@api_router.post("/auth/register")
async def register(req: RegisterRequest, response: Response):
    email = req.email.strip().lower()
    if len(req.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    role = req.role if req.role in ("student", "teacher", "parent") else "student"
    auto_config = get_automatic_disability_settings(req.disability_type or "prefer_not_to_say")

    user_doc = {
        "name": req.name, "email": email,
        "password_hash": hash_password(req.password),
        "role": role, "avatar": req.avatar,
        "onboarding_complete": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "settings": {
            "high_contrast": auto_config.get("high_contrast", False),
            "font_size": "medium",
            "reduce_motion": auto_config.get("reduced_distractions", False),
            "haptic_intensity": "medium", "soundscape_volume": 50,
            "input_channels": {"voice": auto_config.get("voice_nav_enabled", False), "keyboard": True, "text": True},
            "federated_sharing": True
        },
    }

    if role == "student":
        # Generate a unique child code for parent linking
        child_code = secrets.token_urlsafe(4).upper()[:6]
        user_doc.update({
            "disability_type": req.disability_type,
            "grade_level": req.grade_level,
            "learning_style": auto_config.get("learning_style", req.learning_style),
            "child_code": child_code,
            "parent_ids": [],
            "learning_profile": {
                "preferred_language": "english",
                "learning_style": auto_config.get("learning_style", req.learning_style),
                "explanation_style": "conceptual",
                "session_length_preference": 15, "revision_frequency": "daily",
                "reading_speed_wpm": 150.0, "avg_quiz_accuracy": 0.0,
                "hint_usage_rate": 0.0, "completion_rate": 0.0,
                "confidence_level": "medium", "persistence_score": 0.5,
                "attention_span_score": 0.7, "engagement_score": 0.5,
                "strong_subjects": [], "weak_subjects": [],
                "content_complexity": "medium", "max_cognitive_load": 0.7, "struggle_threshold": 3,
                "tts_active": auto_config.get("tts_enabled", False),
                "voice_nav_active": auto_config.get("voice_nav_enabled", False),
                "dyslexia_font_active": auto_config.get("dyslexia_font", False),
                "step_mode_active": auto_config.get("step_by_step_mode", False),
                "large_targets_active": auto_config.get("large_touch_targets", False),
                "captions_active": auto_config.get("captions_enabled", False),
                "visual_feedback_active": auto_config.get("visual_feedback_only", False),
            },
            "xp": 0, "level": 1, "streak": 0,
            "last_active": datetime.now(timezone.utc).isoformat(),
            "achievements": [], "daily_goal_minutes": 30, "subjects": [],
        })
    elif role == "teacher":
        user_doc.update({
            "school_name": req.school_name or "",
            "assigned_classes": req.assigned_classes or [],
            "subject_specialization": req.subject_specialization or "general",
            "onboarding_complete": True,
        })
    elif role == "parent":
        user_doc.update({
            "children_grades": req.children_grades or [],
            "linked_children": [],
            "onboarding_complete": True,
        })

    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    set_auth_cookies(response, access_token, refresh_token)
    user_doc["_id"] = user_id
    return {"user": user_response(user_doc), "access_token": access_token}


@api_router.post("/auth/login")
async def login(req: LoginRequest, response: Response):
    email = req.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    set_auth_cookies(response, access_token, refresh_token)
    return {"user": user_response(user), "access_token": access_token}


@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"user": user_response(user)}


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/", httponly=True, samesite="lax")
    response.delete_cookie("refresh_token", path="/", httponly=True, samesite="lax")
    return {"message": "Logged out"}


@api_router.post("/auth/refresh")
async def refresh_token_endpoint(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        new_access = create_access_token(user_id, user["email"])
        is_prod = os.environ.get("ENV", "development") == "production"
        response.set_cookie(key="access_token", value=new_access, httponly=True, secure=is_prod, samesite="lax", max_age=3600, path="/")
        return {"access_token": new_access}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")


@api_router.post("/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    email = req.email.strip().lower()
    user = await db.users.find_one({"email": email})
    if not user:
        return {"message": "If the email exists, a reset link has been sent"}
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({
        "token": token, "user_id": str(user["_id"]), "email": email,
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=1), "used": False
    })
    base_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
    reset_link = f"{base_url}/reset-password?token={token}"
    logging.info(f"Password reset link for {email}: {reset_link}")
    smtp_host = os.environ.get("SMTP_HOST", "")
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASS", "")
    if smtp_host and smtp_user and smtp_pass:
        try:
            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart
            smtp_port = int(os.environ.get("SMTP_PORT", "587"))
            msg_email = MIMEMultipart("alternative")
            msg_email["Subject"] = "NeuraLearn - Reset Your Password"
            msg_email["From"] = smtp_user
            msg_email["To"] = email
            html_body = f'<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:12px;"><h2 style="color:#118AB2;">NeuraLearn</h2><p>Reset your password:</p><a href="{reset_link}" style="display:inline-block;margin:16px 0;padding:12px 28px;background:#118AB2;color:white;border-radius:8px;text-decoration:none;font-weight:bold;">Reset Password</a><p style="color:#64748b;font-size:13px;">Expires in 1 hour.</p></div>'
            msg_email.attach(MIMEText(html_body, "html"))
            with smtplib.SMTP(smtp_host, smtp_port) as s:
                s.ehlo(); s.starttls(); s.login(smtp_user, smtp_pass)
                s.sendmail(smtp_user, email, msg_email.as_string())
        except Exception as email_err:
            logging.warning(f"Email send failed: {email_err}")
    return {"message": "If the email exists, a reset link has been sent"}


@api_router.post("/auth/reset-password")
async def reset_password(req: ResetPasswordRequest):
    record = await db.password_reset_tokens.find_one({"token": req.token, "used": False})
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    expires_at = record["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=400, detail="Reset token expired")
    if len(req.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    await db.users.update_one({"_id": ObjectId(record["user_id"])}, {"$set": {"password_hash": hash_password(req.new_password)}})
    await db.password_reset_tokens.update_one({"token": req.token}, {"$set": {"used": True}})
    return {"message": "Password reset successfully"}


# ============ USER PROFILE ============

@api_router.put("/user/profile")
async def update_profile(req: UpdateProfileRequest, user: dict = Depends(get_current_user)):
    raw = req.model_dump()
    updates = {}
    for k, v in raw.items():
        if v is None:
            continue
        if k == "learning_profile" and isinstance(v, dict):
            # Merge learning_profile fields individually to avoid overwriting
            for pk, pv in v.items():
                updates[f"learning_profile.{pk}"] = pv
        else:
            updates[k] = v
    if updates:
        updates["updated_at"] = datetime.now(timezone.utc).isoformat()
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": updates})
    updated = await db.users.find_one({"_id": ObjectId(user["_id"])}, {"password_hash": 0})
    updated["_id"] = str(updated["_id"])
    return {"user": user_response(updated)}


@api_router.put("/user/settings")
async def update_settings(req: UpdateSettingsRequest, user: dict = Depends(get_current_user)):
    updates = {}
    for k, v in req.model_dump().items():
        if v is not None:
            updates[f"settings.{k}"] = v
    if updates:
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": updates})
    updated = await db.users.find_one({"_id": ObjectId(user["_id"])}, {"password_hash": 0})
    updated["_id"] = str(updated["_id"])
    return {"user": user_response(updated)}


# ============ PARENT CHILD LINKING ============

@api_router.post("/parent/link-child")
async def link_child(req: LinkChildRequest, user: dict = Depends(get_current_user)):
    """Parent links to a child using the child's 6-char code shown in student settings."""
    if user.get("role") != "parent":
        raise HTTPException(status_code=403, detail="Parent access required")
    child = await db.users.find_one({"child_code": req.child_code.upper().strip(), "role": "student"})
    if not child:
        raise HTTPException(status_code=404, detail="No student found with that code")
    child_id = str(child["_id"])
    already_linked = child_id in (user.get("linked_children") or [])
    if already_linked:
        return {"message": "Already linked", "child": user_response(child)}
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$addToSet": {"linked_children": child_id}})
    await db.users.update_one({"_id": ObjectId(child_id)}, {"$addToSet": {"parent_ids": user["_id"]}})
    return {"message": "Child linked successfully", "child": user_response(child)}


@api_router.get("/parent/linked-children")
async def get_linked_children(user: dict = Depends(get_current_user)):
    """Return only the children explicitly linked by this parent."""
    if user.get("role") not in ("parent", "admin"):
        raise HTTPException(status_code=403, detail="Parent access required")
    linked_ids = user.get("linked_children") or []
    result = []
    for child_id in linked_ids:
        try:
            child = await db.users.find_one({"_id": ObjectId(child_id)}, {"password_hash": 0})
            if not child:
                continue
            child["_id"] = str(child["_id"])
            sessions = await db.sessions.find({"user_id": child["_id"]}, {"_id": 0}).to_list(50)
            mastery = await db.concept_mastery.find({"user_id": child["_id"]}, {"_id": 0}).to_list(50)
            concepts_mastered = sum(1 for m in mastery if m.get("score", 0) >= 70)
            total_time = sum(s.get("time_spent_seconds", 0) for s in sessions)
            result.append({
                **user_response(child),
                "session_count": len(sessions),
                "concepts_mastered": concepts_mastered,
                "total_time_minutes": round(total_time / 60),
                "recent_sessions": sessions[-5:],
                "avg_score": round(sum(s.get("score", 0) for s in sessions) / len(sessions)) if sessions else 0,
            })
        except Exception:
            continue
    return {"children": result}


@api_router.get("/student/my-code")
async def get_my_child_code(user: dict = Depends(get_current_user)):
    """Student gets their unique child code to share with parents."""
    if user.get("role") != "student":
        raise HTTPException(status_code=403, detail="Student access required")
    code = user.get("child_code")
    if not code:
        code = secrets.token_urlsafe(4).upper()[:6]
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": {"child_code": code}})
    return {"child_code": code}


# ============ STUDENT HEARTBEAT (for live classroom) ============

@api_router.post("/student/heartbeat")
async def student_heartbeat(request: Request, user: dict = Depends(get_current_user)):
    """Student pings this every 60s while active — keeps classroom heatmap accurate."""
    if user.get("role") != "student":
        raise HTTPException(status_code=403, detail="Student access required")
    now_iso = datetime.now(timezone.utc).isoformat()
    update_fields = {"last_active": now_iso}
    try:
        body = await request.json()
        if body.get("emotion_state"):
            update_fields["current_emotion"] = body["emotion_state"]
    except Exception:
        pass
    await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": update_fields})
    return {"ok": True}


# ============ LESSONS ============

@api_router.get("/lessons")
async def get_lessons(request: Request, grade: Optional[str] = None, subject: Optional[str] = None):
    query = {}
    try:
        user = await get_current_user(request)
        if user.get("role") in ("student", "learner") and not grade:
            grade = user.get("grade_level")
    except Exception:
        pass
    if grade:
        query["grade"] = grade
    if subject:
        query["subject"] = subject
    lessons = await db.lessons.find(query, {"_id": 0}).to_list(500)
    return {"lessons": lessons}


@api_router.get("/lessons/{lesson_id}")
async def get_lesson(lesson_id: str, request: Request):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    # Adapt quiz based on Learning Twin DNA content_complexity
    try:
        user = await get_current_user(request)
        complexity = user.get("learning_profile", {}).get("content_complexity", "medium")
        quiz = lesson.get("quiz", [])

        if quiz and len(quiz) >= 3:
            import random as _random
            # Seed shuffle per user+lesson so it's consistent within a session
            rng = _random.Random(f"{user.get('_id', '')}-{lesson_id}")

            if complexity == "low":
                # Foundation: shuffle and take first 3, add hints, rewrite options order
                shuffled = list(quiz)
                rng.shuffle(shuffled)
                adapted = []
                for q in shuffled[:3]:
                    q = dict(q)
                    q["difficulty_label"] = "Foundation"
                    q["hint"] = "Tip: Focus on the key concept from the lesson introduction."
                    opts = list(q.get("options", []))
                    rng.shuffle(opts)
                    q["options"] = opts
                    adapted.append(q)
                lesson = dict(lesson)
                lesson["quiz"] = adapted
                lesson["quiz_difficulty"] = "foundation"
                lesson["quiz_note"] = "Quiz adapted to Foundation level — 3 questions to build confidence."

            elif complexity == "high":
                # Advanced: shuffle all, shuffle options, mark last 2 as challenge
                shuffled = list(quiz)
                rng.shuffle(shuffled)
                adapted = []
                for i, q in enumerate(shuffled):
                    q = dict(q)
                    q["difficulty_label"] = "Advanced"
                    if i >= len(shuffled) - 2:
                        q["challenge"] = True
                    opts = list(q.get("options", []))
                    rng.shuffle(opts)
                    q["options"] = opts
                    adapted.append(q)
                lesson = dict(lesson)
                lesson["quiz"] = adapted
                lesson["quiz_difficulty"] = "advanced"
                lesson["quiz_note"] = "Quiz at Advanced level — all questions including challenge problems."

            else:
                # Standard: shuffle question order and option order
                shuffled = list(quiz)
                rng.shuffle(shuffled)
                adapted = []
                for q in shuffled:
                    q = dict(q)
                    opts = list(q.get("options", []))
                    rng.shuffle(opts)
                    q["options"] = opts
                    adapted.append(q)
                lesson = dict(lesson)
                lesson["quiz"] = adapted
                lesson["quiz_difficulty"] = "standard"
                lesson["quiz_note"] = "Quiz at Standard level."

    except Exception:
        pass  # unauthenticated or error — serve default quiz

    return {"lesson": lesson}


@api_router.post("/lessons/submit-quiz")
async def submit_quiz(req: SubmitQuizRequest, user: dict = Depends(get_current_user)):
    lesson = await db.lessons.find_one({"id": req.lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    quiz = lesson.get("quiz", [])

    # Score ONLY against the questions the student was actually shown.
    # The lesson GET endpoint may trim the quiz (e.g. 3 questions for foundation),
    # so we score against whichever questions the student answered, not the full 5.
    answered_ids = set(req.answers.keys())
    if answered_ids:
        # Filter quiz to only the questions the student saw
        scored_quiz = [q for q in quiz if q["id"] in answered_ids]
        # Fallback: if no IDs match (old format), score all
        if not scored_quiz:
            scored_quiz = quiz
    else:
        scored_quiz = quiz

    correct = 0
    total = len(scored_quiz)
    for q in scored_quiz:
        if req.answers.get(q["id"]) == q["correct_answer"]:
            correct += 1
    score = round((correct / total) * 100) if total > 0 else 0

    # Neural Twin DNA Evolution
    profile = user.get("learning_profile", {})
    prev_accuracy = profile.get("avg_quiz_accuracy", None)

    # For first quiz: use the actual score directly (not averaged with 0)
    if prev_accuracy is None or prev_accuracy == 0:
        profile["avg_quiz_accuracy"] = float(score)
    else:
        profile["avg_quiz_accuracy"] = round((prev_accuracy + score) / 2, 2)
    hints = 0

    if req.dynamic_metrics:
        hints = req.dynamic_metrics.get("hintUsage", 0)
        profile["hint_usage_rate"] = round((profile.get("hint_usage_rate", 0) + (hints / 5)) / 2, 2)
        if score > 80 and hints == 0:
            profile["confidence_level"] = "high"
        elif score < 50:
            profile["confidence_level"] = "low"
        else:
            profile["confidence_level"] = "medium"
        time_ratio = min(2.0, req.time_spent_seconds / 300) if req.time_spent_seconds > 0 else 1.0
        profile["attention_span_score"] = round((profile.get("attention_span_score", 0.7) + (1.0 - abs(1.0 - time_ratio))) / 2, 2)
        interactions = req.dynamic_metrics.get("interactions", 0)
        profile["engagement_score"] = round((profile.get("engagement_score", 0.5) + min(1.0, interactions / 10)) / 2, 2)
        if profile["avg_quiz_accuracy"] > 85:
            profile["content_complexity"] = "high"
        elif profile["avg_quiz_accuracy"] < 40:
            profile["content_complexity"] = "low"
        if interactions > 15 and profile.get("learning_style") != "interactive":
            profile["learning_style"] = "interactive"
            profile["explanation_style"] = "practical"

    # Update subject strengths/weaknesses — recalculate from all sessions for this subject
    subject = lesson.get("subject", "")
    if subject:
        # Get all recent scores for this subject to compute running average
        subject_sessions = await db.sessions.find(
            {"user_id": user["_id"]},
            {"_id": 0, "lesson_id": 1, "score": 1}
        ).sort("completed_at", -1).to_list(30)

        # Find lessons for this subject
        subj_lesson_ids = {s["lesson_id"] for s in subject_sessions}
        subj_lessons = await db.lessons.find(
            {"id": {"$in": list(subj_lesson_ids)}, "subject": subject},
            {"_id": 0, "id": 1}
        ).to_list(50)
        subj_ids = {l["id"] for l in subj_lessons}

        subj_scores = [s["score"] for s in subject_sessions if s["lesson_id"] in subj_ids]
        # Include current score
        subj_scores.append(score)
        subject_avg = sum(subj_scores) / len(subj_scores) if subj_scores else score

        strong = profile.get("strong_subjects", [])
        weak = profile.get("weak_subjects", [])

        if subject_avg >= 65:
            # Subject average is good — mark strong, remove from weak
            if subject not in strong:
                strong.append(subject)
            weak = [s for s in weak if s != subject]
        elif subject_avg < 50:
            # Consistently weak — add to weak, may remove from strong
            if subject not in weak:
                weak.append(subject)
            if subject_avg < 40:
                strong = [s for s in strong if s != subject]
        else:
            # 50-64%: improving — remove from weak but not yet strong
            weak = [s for s in weak if s != subject]

        profile["strong_subjects"] = strong
        profile["weak_subjects"] = weak

    # ── Prune stale weak_subjects that the student has never actually attempted ──
    # Subjects set at registration or via old seed data are removed here so they
    # never permanently dominate recommendations.
    if profile.get("weak_subjects"):
        all_sessions = await db.sessions.find(
            {"user_id": user["_id"]},
            {"_id": 0, "lesson_id": 1}
        ).to_list(200)
        attempted_lesson_ids = {s["lesson_id"] for s in all_sessions}
        if attempted_lesson_ids:
            # Find which subjects the student has actually attempted
            attempted_lessons = await db.lessons.find(
                {"id": {"$in": list(attempted_lesson_ids)}},
                {"_id": 0, "subject": 1}
            ).to_list(len(attempted_lesson_ids))
            attempted_subjects = {l["subject"] for l in attempted_lessons}
            # Only keep weak subjects the student has genuinely attempted
            profile["weak_subjects"] = [s for s in profile["weak_subjects"] if s in attempted_subjects]
        else:
            # No sessions at all — clear all stale weak subjects
            profile["weak_subjects"] = []

    # Update completion_rate
    total_sessions = await db.sessions.count_documents({"user_id": user["_id"]})
    total_lessons = await db.lessons.count_documents({"grade": user.get("grade_level", "class_1")})
    profile["completion_rate"] = round(min(1.0, (total_sessions + 1) / max(1, total_lessons)), 2)

    # Mastery in knowledge graph
    concept_id = lesson.get("concept_id", lesson["id"])
    await db.concept_mastery.update_one(
        {"user_id": user["_id"], "concept_id": concept_id},
        {"$set": {"score": score, "last_attempted": datetime.now(timezone.utc).isoformat(), "concept_id": concept_id, "user_id": user["_id"]}},
        upsert=True
    )

    # ── XP Calculation ─────────────────────────────────────────────────────
    # Base: score / 10  (100% = 10 XP, 70% = 7 XP)
    # Bonus: +5 for perfect score, +3 for first attempt, +2 for speed (<60s)
    # Focus bonus: +10 for completing 25 min focus session (separate endpoint)
    xp_gained = score // 10
    if score == 100:
        xp_gained += 5   # Perfect score bonus
    total_sessions_check = await db.sessions.count_documents({"user_id": user["_id"], "lesson_id": req.lesson_id})
    if total_sessions_check == 0:
        xp_gained += 3   # First attempt bonus
    if req.time_spent_seconds and 10 < req.time_spent_seconds < 60:
        xp_gained += 2   # Speed bonus

    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$inc": {"xp": xp_gained}, "$set": {"last_active": datetime.now(timezone.utc).isoformat(), "learning_profile": profile}}
    )

    # Log session
    await db.sessions.insert_one({
        "id": str(uuid.uuid4()), "user_id": user["_id"],
        "lesson_id": req.lesson_id, "score": score, "correct": correct, "total": total,
        "xp_gained": xp_gained, "time_spent_seconds": req.time_spent_seconds,
        "completed_at": datetime.now(timezone.utc).isoformat()
    })

    # Struggle Detection — if student fails same lesson 3x with score < 50, notify teacher
    if score < 50:
        recent_attempts = await db.sessions.find(
            {"user_id": user["_id"], "lesson_id": req.lesson_id},
            {"_id": 0, "score": 1}
        ).sort("completed_at", -1).to_list(3)
        low_scores = [s for s in recent_attempts if s.get("score", 100) < 50]
        struggle_threshold = profile.get("struggle_threshold", 3)
        if len(low_scores) >= struggle_threshold - 1:  # -1 because current session not yet saved
            # Find teacher via enrollment
            enrollment = await db.enrollments.find_one({"studentId": user["_id"], "status": "active"})
            if enrollment:
                teacher_id = enrollment.get("teacherId")
                if teacher_id:
                    struggle_msg = (
                        f"⚠️ Struggle Alert: {user.get('name', 'A student')} has scored below 50% "
                        f"on '{lesson.get('title', req.lesson_id)}' {len(low_scores) + 1} times. "
                        f"They may need extra support."
                    )
                    await db.messages.insert_one({
                        "id": str(uuid.uuid4()),
                        "from_user_id": "system",
                        "to_user_id": teacher_id,
                        "text": struggle_msg,
                        "type": "struggle_alert",
                        "student_id": user["_id"],
                        "lesson_id": req.lesson_id,
                        "created_at": datetime.now(timezone.utc).isoformat(),
                        "read": False,
                    })

    # SM-2 spaced repetition
    existing_sr = await db.spaced_repetition.find_one({"user_id": user["_id"], "lesson_id": req.lesson_id})
    prev_score = existing_sr.get("last_score", 0) if existing_sr else 0
    if existing_sr:
        sr_update = sm2_next_review(existing_sr.get("ease_factor", 2.5), existing_sr.get("interval", 1), existing_sr.get("repetitions", 0), score)
    else:
        sr_update = sm2_next_review(2.5, 1, 0, score)
    await db.spaced_repetition.update_one(
        {"user_id": user["_id"], "lesson_id": req.lesson_id},
        {"$set": {**sr_update, "user_id": user["_id"], "lesson_id": req.lesson_id, "last_score": score}},
        upsert=True
    )

    # Streak update
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    last_active_str = user_doc.get("last_active", "")
    streak = user_doc.get("streak", 0)
    try:
        last_active = datetime.fromisoformat(last_active_str.replace("Z", "+00:00")) if last_active_str else None
        now = datetime.now(timezone.utc)
        if last_active:
            days_diff = (now.date() - last_active.date()).days
            if days_diff == 1:
                streak += 1
            elif days_diff > 1:
                streak = 1
        else:
            streak = 1
    except Exception:
        streak = max(1, streak)

    new_xp = (user_doc.get("xp", 0) or 0) + xp_gained
    # Level formula: each level requires progressively more XP
    # Level 1: 0-99 XP, Level 2: 100-249, Level 3: 250-449, Level 4: 450-699...
    # XP needed for level n = 100 + (n-1)*50  → cumulative threshold grows by 50 each level
    def xp_to_level(xp):
        level = 1
        threshold = 100
        accumulated = 0
        while xp >= accumulated + threshold:
            accumulated += threshold
            level += 1
            threshold += 50  # each level needs 50 more XP than the previous
        return level
    new_level = xp_to_level(new_xp)
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$set": {"streak": streak, "level": new_level, "last_active": datetime.now(timezone.utc).isoformat()}}
    )

    # Achievements
    session_count_new = total_sessions + 1
    new_achievements = await award_achievements(
        user["_id"], score, streak, req.time_spent_seconds, hints, session_count_new, prev_score
    )

    return {
        "score": score, "correct": correct, "total": total,
        "xp_gained": xp_gained, "streak": streak,
        "next_review_date": sr_update.get("next_review_date"),
        "interval_days": sr_update.get("interval"),
        "new_achievements": new_achievements,
    }


# ============ SM-2 ALGORITHM (fixed encoding) ============

def sm2_next_review(ease_factor: float, interval: int, repetitions: int, score: int) -> dict:
    """
    SM-2 Spaced Repetition Algorithm.
    score: 0–100  →  quality: 0–5
    
    Schedule:
      quality >= 3 (score >= 60%):
        rep 0 → 1 day, rep 1 → 6 days, rep 2+ → prev_interval * ease_factor
      quality < 3 (score < 60%):
        reset interval to 1 day, keep repetitions (don't regress student progress)
    """
    quality = round(score / 20)  # maps 0-100 to 0-5

    if quality < 3:
        # Failed — restart interval but don't reset repetitions completely
        # (keeps ease_factor adjustments, just reschedules sooner)
        interval = 1
    else:
        if repetitions == 0:
            interval = 1
        elif repetitions == 1:
            interval = 6
        else:
            interval = max(1, round(interval * ease_factor))
        repetitions += 1

    # Ease factor adjustment (SM-2 formula)
    ease_factor = max(1.3, ease_factor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))

    # Store next review as UTC ISO string without microseconds for clean comparison
    next_review = datetime.now(timezone.utc).replace(microsecond=0) + timedelta(days=interval)
    return {
        "ease_factor": round(ease_factor, 2),
        "interval": interval,
        "repetitions": repetitions,
        "next_review_date": next_review.isoformat()
    }


# ============ SPACED REPETITION ============

@api_router.get("/spaced-repetition/due")
async def get_due_reviews(user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    due = await db.spaced_repetition.find({"user_id": user["_id"], "next_review_date": {"$lte": now}}, {"_id": 0}).to_list(20)
    result = []
    for item in due:
        lesson = await db.lessons.find_one({"id": item["lesson_id"]}, {"_id": 0, "title": 1, "subject": 1, "grade": 1, "id": 1})
        if lesson:
            result.append({**item, "lesson": lesson})
    return {"due_reviews": result, "count": len(result)}


@api_router.get("/spaced-repetition/schedule")
async def get_schedule(user: dict = Depends(get_current_user)):
    schedule = await db.spaced_repetition.find({"user_id": user["_id"]}, {"_id": 0}).to_list(200)
    return {"schedule": schedule}


# ============ RECOMMENDATIONS ============

@api_router.get("/recommendations")
async def get_recommendations(user: dict = Depends(get_current_user)):
    """Proactive next-lesson recommendations based on actual recent performance."""
    profile = user.get("learning_profile", {})
    grade = user.get("grade_level", "class_1")

    # ── Recalculate weak subjects from recent sessions (last 20) ──────────
    # This prevents stale weak_subjects from permanently dominating suggestions
    recent_sessions = await db.sessions.find(
        {"user_id": user["_id"]},
        {"_id": 0, "lesson_id": 1, "score": 1}
    ).sort("completed_at", -1).to_list(20)

    attempted_ids = {s["lesson_id"] for s in recent_sessions}

    # Build per-subject average score from recent sessions
    if recent_sessions:
        lesson_ids = list(attempted_ids)
        lessons_meta = await db.lessons.find(
            {"id": {"$in": lesson_ids}},
            {"_id": 0, "id": 1, "subject": 1}
        ).to_list(len(lesson_ids))
        id_to_subject = {l["id"]: l["subject"] for l in lessons_meta}

        subject_scores = {}
        subject_counts = {}
        for s in recent_sessions:
            subj = id_to_subject.get(s["lesson_id"])
            if subj:
                subject_scores[subj] = subject_scores.get(subj, 0) + s.get("score", 0)
                subject_counts[subj] = subject_counts.get(subj, 0) + 1

        # Recalculate dynamic weak subjects: avg < 60% in recent attempts
        dynamic_weak = [
            subj for subj, total in subject_scores.items()
            if subject_counts[subj] > 0 and (total / subject_counts[subj]) < 60
        ]
    else:
        # No sessions yet — do NOT surface stale stored weak_subjects as a reason.
        # Weak subjects are only meaningful once the student has actually attempted them.
        dynamic_weak = []

    # ── Build recommendations ──────────────────────────────────────────────
    # Priority 1: unattempted lessons in weak subjects
    reco = []
    if dynamic_weak:
        query = {"grade": grade, "id": {"$nin": list(attempted_ids)}, "subject": {"$in": dynamic_weak}}
        reco = await db.lessons.find(
            query, {"_id": 0, "id": 1, "title": 1, "subject": 1, "grade": 1}
        ).to_list(5)

    # Priority 2: if not enough from weak subjects, add any unattempted lesson
    if len(reco) < 3:
        exclude_ids = list(attempted_ids) + [r["id"] for r in reco]
        fallback = await db.lessons.find(
            {"grade": grade, "id": {"$nin": exclude_ids}},
            {"_id": 0, "id": 1, "title": 1, "subject": 1, "grade": 1}
        ).to_list(5 - len(reco))
        reco.extend(fallback)

    # Priority 3: if student has attempted all lessons, suggest lowest-scored ones
    if not reco and recent_sessions:
        low_score_sessions = sorted(recent_sessions, key=lambda s: s.get("score", 100))[:5]
        low_ids = [s["lesson_id"] for s in low_score_sessions]
        reco = await db.lessons.find(
            {"id": {"$in": low_ids}},
            {"_id": 0, "id": 1, "title": 1, "subject": 1, "grade": 1}
        ).to_list(5)

    return {"recommendations": reco, "based_on_weak": dynamic_weak}


# ============ KNOWLEDGE GRAPH ============

@api_router.get("/knowledge-graph")
async def get_knowledge_graph(request: Request):
    try:
        user = await get_current_user(request)
        grade = user.get("grade_level")
        role = user.get("role")
        if role in ("student", "learner") and grade:
            grade_order = ["class_1","class_2","class_3","class_4","class_5","class_6","class_7","class_8","class_9","class_10","class_11","class_12"]
            try:
                grade_idx = grade_order.index(grade)
                allowed_grades = grade_order[:grade_idx + 1]
            except ValueError:
                allowed_grades = [grade]
            concepts = await db.concepts.find({"grade": {"$in": allowed_grades}}, {"_id": 0}).to_list(500)
            grade_lessons = await db.lessons.find({"grade": grade}, {"_id": 0, "id": 1, "concept_id": 1}).to_list(300)
            lesson_map = {l.get("concept_id"): l.get("id") for l in grade_lessons}
            for c in concepts:
                c["lesson_id"] = lesson_map.get(c.get("id"))
            return {"concepts": concepts, "student_grade": grade}
    except Exception as e:
        logging.warning(f"[knowledge-graph] auth/error: {e}")
        from fastapi import HTTPException
        raise HTTPException(status_code=401, detail="Authentication required")


@api_router.get("/knowledge-graph/mastery")
async def get_mastery(user: dict = Depends(get_current_user)):
    mastery = await db.concept_mastery.find({"user_id": user["_id"]}, {"_id": 0}).to_list(200)
    return {"mastery": mastery}


# ============ ANALYTICS ============

@api_router.get("/analytics")
async def get_analytics(user: dict = Depends(get_current_user)):
    sessions = await db.sessions.find({"user_id": user["_id"]}, {"_id": 0}).to_list(500)
    mastery = await db.concept_mastery.find({"user_id": user["_id"]}, {"_id": 0}).to_list(200)
    total_time = sum(s.get("time_spent_seconds", 0) for s in sessions)
    concepts_mastered = sum(1 for m in mastery if m.get("score", 0) >= 70)
    return {"sessions": sessions, "mastery": mastery, "total_time_seconds": total_time, "concepts_mastered": concepts_mastered, "total_sessions": len(sessions)}


# ============ LEADERBOARD ============

@api_router.get("/leaderboard")
async def get_leaderboard(request: Request):
    """Top 20 students by XP within the same grade."""
    try:
        user = await get_current_user(request)
        grade = user.get("grade_level", "class_1")
        my_id = user.get("_id") or user.get("id")
    except Exception:
        raise HTTPException(status_code=401, detail="Not authenticated")

    students = await db.users.find(
        {"role": "student", "grade_level": grade},
        {"_id": 1, "name": 1, "avatar": 1, "xp": 1, "level": 1, "streak": 1}
    ).sort("xp", -1).to_list(20)

    result = []
    my_rank = None
    for i, s in enumerate(students):
        s_id = str(s["_id"])
        entry = {
            "rank": i + 1,
            "id": s_id,
            "name": s.get("name", ""),
            "avatar": s.get("avatar", "owl"),
            "xp": s.get("xp", 0),
            "level": s.get("level", 1),
            "streak": s.get("streak", 0),
            "is_me": s_id == my_id,
        }
        result.append(entry)
        if s_id == my_id:
            my_rank = i + 1

    # If current user not in top 20, get their rank
    if my_rank is None:
        count_above = await db.users.count_documents({"role": "student", "grade_level": grade, "xp": {"$gt": user.get("xp", 0)}})
        my_rank = count_above + 1

    return {"leaderboard": result, "my_rank": my_rank, "grade": grade}


# ============ ACHIEVEMENTS ============

@api_router.get("/achievements")
async def get_achievements(user: dict = Depends(get_current_user)):
    """Return user's earned achievements with metadata."""
    earned = set(user.get("achievements", []))
    result = []
    for ach in ACHIEVEMENT_DEFINITIONS:
        result.append({**ach, "earned": ach["id"] in earned})
    return {"achievements": result, "earned_count": len(earned), "total_count": len(ACHIEVEMENT_DEFINITIONS)}


# ============ TEACHER CUSTOM LESSON ============

class CreateLessonRequest(BaseModel):
    title: str
    subject: str
    grade: str
    introduction: str
    explanation: str
    quiz: Optional[List[dict]] = []

@api_router.post("/teacher/lessons/create")
async def create_teacher_lesson(req: CreateLessonRequest, user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    import uuid
    lesson_id = f"custom_{str(uuid.uuid4())[:8]}"
    lesson = {
        "id": lesson_id,
        "title": req.title,
        "subject": req.subject.lower().replace(" ", "_"),
        "grade": req.grade,
        "introduction": req.introduction,
        "explanation": req.explanation,
        "quiz": req.quiz,
        "difficulty": 1,
        "created_by": user["_id"],
        "is_custom": True,
        "examples": [],
        "key_concepts": [],
        "concept_id": lesson_id,
    }
    await db.lessons.insert_one(lesson)
    lesson.pop("_id", None)
    return {"lesson": lesson, "message": "Lesson created successfully"}


# ============ TEACHER ENDPOINTS ============

@api_router.get("/teacher/students")
async def get_teacher_students(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    
    # Get students via enrollment
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(500)
    student_ids = [ObjectId(e["studentId"]) for e in enrollments]
    
    query = {"_id": {"$in": student_ids}}
    students = await db.users.find(query, {"password_hash": 0}).to_list(500)
    result = []
    for s in students:
        s["_id"] = str(s["_id"])
        sessions = await db.sessions.find({"user_id": s["_id"]}, {"_id": 0}).to_list(100)
        avg_score = round(sum(s2.get("score", 0) for s2 in sessions) / len(sessions)) if sessions else 0
        result.append({**user_response(s), "session_count": len(sessions), "avg_score": avg_score})
    return {"students": result}


@api_router.get("/teacher/class-analytics")
async def get_class_analytics(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    
    # Get students via enrollment
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(500)
    student_ids = [ObjectId(e["studentId"]) for e in enrollments]
    
    query = {"_id": {"$in": student_ids}}
    students = await db.users.find(query, {"_id": 1, "name": 1, "grade_level": 1, "xp": 1, "streak": 1}).to_list(500)
    class_stats = {}
    for s in students:
        grade = s.get("grade_level", "unknown")
        if grade not in class_stats:
            class_stats[grade] = {"grade": grade, "student_count": 0, "total_xp": 0, "avg_streak": 0}
        class_stats[grade]["student_count"] += 1
        class_stats[grade]["total_xp"] += s.get("xp", 0)
        class_stats[grade]["avg_streak"] += s.get("streak", 0)
    for g in class_stats:
        n = class_stats[g]["student_count"]
        if n > 0:
            class_stats[g]["avg_xp"] = round(class_stats[g]["total_xp"] / n)
            class_stats[g]["avg_streak"] = round(class_stats[g]["avg_streak"] / n)
    return {"class_stats": list(class_stats.values()), "total_students": len(students)}


@api_router.get("/teacher/lessons")
async def get_teacher_lessons(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    assigned_classes = user.get("assigned_classes", [])
    query = {}
    if assigned_classes:
        query["grade"] = {"$in": assigned_classes}
    lessons = await db.lessons.find(query, {"_id": 0}).to_list(500)
    return {"lessons": lessons}


@api_router.get("/teacher/risk-report")
async def get_risk_report(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    
    # Get students via enrollment
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(500)
    student_ids = [ObjectId(e["studentId"]) for e in enrollments]
    
    query = {"_id": {"$in": student_ids}}
    students = await db.users.find(query, {"password_hash": 0}).to_list(500)
    at_risk = []
    for s in students:
        s_id = str(s["_id"])
        sessions = await db.sessions.find({"user_id": s_id}, {"_id": 0}).to_list(20)
        recent = sessions[-5:] if sessions else []
        avg_score = round(sum(x.get("score", 0) for x in recent) / len(recent)) if recent else 0
        days_since = 999
        if sessions:
            try:
                last = datetime.fromisoformat(sessions[-1]["completed_at"].replace("Z", "+00:00"))
                days_since = (datetime.now(timezone.utc) - last).days
            except Exception:
                pass
        risk_level = "low"
        risk_reasons = []
        if avg_score < 50 and len(recent) >= 2:
            risk_level = "high"
            risk_reasons.append(f"Low avg score ({avg_score}%)")
        if days_since > 3:
            risk_level = "high" if risk_level == "high" else "medium"
            risk_reasons.append(f"Inactive {days_since} days")
        if s.get("streak", 0) == 0:
            risk_level = "medium" if risk_level == "low" else risk_level
            risk_reasons.append("No streak")
        if risk_level != "low":
            at_risk.append({
                "id": s_id, "name": s.get("name"), "grade_level": s.get("grade_level"),
                "avatar": s.get("avatar"), "risk_level": risk_level, "risk_reasons": risk_reasons,
                "avg_score": avg_score, "days_inactive": days_since, "streak": s.get("streak", 0),
            })
    return {"at_risk": at_risk, "total_at_risk": len(at_risk)}


@api_router.get("/teacher/misconceptions")
async def get_misconceptions(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    # Use enrollments to find students (works even without assigned_classes)
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(500)
    student_ids = [e["studentId"] for e in enrollments]
    if not student_ids:
        return {"misconceptions": []}
    sessions = await db.sessions.find({"user_id": {"$in": student_ids}, "score": {"$lt": 70}}, {"_id": 0, "lesson_id": 1, "score": 1}).to_list(500)
    lesson_errors = {}
    for s in sessions:
        lid = s["lesson_id"]
        lesson_errors[lid] = lesson_errors.get(lid, 0) + 1
    heatmap = sorted([{"lesson_id": k, "error_count": v} for k, v in lesson_errors.items()], key=lambda x: x["error_count"], reverse=True)[:10]
    for item in heatmap:
        lesson = await db.lessons.find_one({"id": item["lesson_id"]}, {"_id": 0, "title": 1, "subject": 1})
        if lesson:
            item.update(lesson)
    return {"misconceptions": heatmap}


@api_router.get("/teacher/students/concept-mastery")
async def get_students_concept_mastery(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(200)
    student_ids = [ObjectId(e["studentId"]) for e in enrollments]
    students = await db.users.find({"_id": {"$in": student_ids}}, {"_id": 1, "name": 1, "avatar": 1, "grade_level": 1}).to_list(200)
    result = []
    for s in students:
        s_id = str(s["_id"])
        sessions = await db.sessions.find({"user_id": s_id}, {"_id": 0, "lesson_id": 1, "score": 1}).to_list(200)
        lesson_scores = {}
        for sess in sessions:
            lid = sess["lesson_id"]
            lesson_scores[lid] = max(lesson_scores.get(lid, 0), sess.get("score", 0))
        result.append({
            "id": s_id, "name": s.get("name", ""), "avatar": s.get("avatar", "owl"),
            "grade_level": s.get("grade_level", ""), "lesson_scores": lesson_scores,
            "avg_score": round(sum(lesson_scores.values()) / len(lesson_scores)) if lesson_scores else 0,
        })
    return {"students": result}


@api_router.get("/teacher/students/status")
async def get_students_status(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("teacher", "admin"):
        raise HTTPException(status_code=403, detail="Teacher access required")
    
    enrollments = await db.enrollments.find({"teacherId": str(user["_id"]), "status": "active"}).to_list(200)
    student_ids = [ObjectId(e["studentId"]) for e in enrollments]
    
    students = await db.users.find(
        {"_id": {"$in": student_ids}},
        {"_id": 1, "name": 1, "grade_level": 1, "avatar": 1, "streak": 1, "last_active": 1, "current_emotion": 1}
    ).to_list(200)
    result = []
    now = datetime.now(timezone.utc)
    for s in students:
        s_id = str(s["_id"])
        sessions = await db.sessions.find({"user_id": s_id}, {"_id": 0, "score": 1, "completed_at": 1}).sort("completed_at", -1).to_list(3)
        
        last_active_str = s.get("last_active", "")
        is_online = False
        days_inactive = 999
        if last_active_str:
            try:
                last_active = datetime.fromisoformat(last_active_str.replace("Z", "+00:00"))
                diff = now - last_active
                is_online = diff.total_seconds() < 120
                days_inactive = diff.days
            except Exception:
                pass
        
        avg_recent = round(sum(s2.get("score", 0) for s2 in sessions) / len(sessions)) if sessions else 0
        streak = s.get("streak", 0)
        
        if is_online:
            status = "yellow" if (avg_recent < 40 and len(sessions) >= 1) else "green"
        else:
            status = "red" if (days_inactive > 2 or (avg_recent < 40 and len(sessions) >= 2)) else "yellow"
                
        result.append({
            "id": s_id, "name": s.get("name", ""), "grade_level": s.get("grade_level", ""),
            "avatar": s.get("avatar", "owl"), "status": status, "avg_score": avg_recent,
            "streak": streak, "days_inactive": days_inactive, "session_count": len(sessions),
            "is_online": is_online, "emotion": s.get("current_emotion", "neutral")
        })
    return {"students": result, "total": len(result)}


# ============ PARENT ENDPOINTS (grade-based fallback) ============

@api_router.get("/parent/children-progress")
async def get_children_progress(user: dict = Depends(get_current_user)):
    """Returns linked children first, then grade-matched as fallback."""
    if user.get("role") not in ("parent", "admin"):
        raise HTTPException(status_code=403, detail="Parent access required")

    linked_ids = user.get("linked_children") or []
    children_grades = user.get("children_grades", [])

    if linked_ids:
        # Use real linked children
        query = {"_id": {"$in": [ObjectId(i) for i in linked_ids if ObjectId.is_valid(i)]}, "role": "student"}
    else:
        return {"children": []}

    students = await db.users.find(query, {"password_hash": 0}).to_list(200)
    result = []
    for s in students:
        s["_id"] = str(s["_id"])
        sessions = await db.sessions.find({"user_id": s["_id"]}, {"_id": 0}).to_list(50)
        mastery = await db.concept_mastery.find({"user_id": s["_id"]}, {"_id": 0}).to_list(50)
        concepts_mastered = sum(1 for m in mastery if m.get("score", 0) >= 70)
        total_time = sum(s2.get("time_spent_seconds", 0) for s2 in sessions)
        result.append({
            **user_response(s),
            "session_count": len(sessions),
            "concepts_mastered": concepts_mastered,
            "total_time_minutes": round(total_time / 60),
            "recent_sessions": sessions[-5:],
            "avg_score": round(sum(s2.get("score", 0) for s2 in sessions) / len(sessions)) if sessions else 0,
        })
    return {"children": result}


@api_router.get("/parent/grade-lessons")
async def get_grade_lessons(user: dict = Depends(get_current_user)):
    if user.get("role") not in ("parent", "admin"):
        raise HTTPException(status_code=403, detail="Parent access required")
    children_grades = user.get("children_grades", [])
    query = {}
    if children_grades:
        query["grade"] = {"$in": children_grades}
    lessons = await db.lessons.find(query, {"_id": 0}).to_list(500)
    return {"lessons": lessons}


# ============ AI TUTOR ============

# Simple in-memory rate limit: 20 requests per user per minute
# Entries are cleaned up on each request to prevent unbounded growth
_tutor_rate: dict = {}

@api_router.post("/ai/tutor")
async def ai_tutor(req: AITutorRequest, user: dict = Depends(get_current_user)):
    import time
    uid = user["_id"]
    now = time.time()
    window = _tutor_rate.get(uid, [])
    window = [t for t in window if now - t < 60]
    if len(window) >= 20:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a moment.")
    window.append(now)
    _tutor_rate[uid] = window
    # Purge stale entries for users inactive > 5 minutes to prevent memory leak
    if len(_tutor_rate) > 500:
        cutoff = now - 300
        stale = [k for k, v in _tutor_rate.items() if not v or max(v) < cutoff]
        for k in stale:
            del _tutor_rate[k]
    grade_label = (req.grade_level or "").replace("_", " ").replace("class ", "Class ").strip() or "Class 5"
    disability = req.disability_type or "prefer_not_to_say"
    profile = req.learning_profile or user.get("learning_profile", {})
    style = profile.get("learning_style") or "visual"
    complexity = profile.get("content_complexity") or "medium"

    # Build disability-specific behaviour instructions
    disability_instructions = {
        "visual": """- You MUST proactively ask the student what they want to do next after every response.
- Always end with one of: 'Would you like me to explain more?', 'Shall I give you an example?', or 'Ready for the next concept?'
- Never reference diagrams or visual elements. Describe everything verbally.
- Speak in a warm, conversational tone as if talking to the student.""",
        "dyslexia": """- Use bullet points for every explanation.
- Keep every sentence under 12 words.
- Bold key terms using markdown **term**.
- Avoid complex vocabulary.""",
        "hearing": """- Text-only responses. Never reference audio, sounds, or 'listening'.
- Use visual metaphors (shapes, colours, positions).
- Structure responses with clear headings and bullet points.""",
        "cognitive": """- One idea per response only. Never combine multiple concepts.
- Use numbered steps for any process.
- Always confirm understanding: end with 'Does that make sense? Tell me in your own words.'
- Use very simple vocabulary.""",
        "motor": """- Keep responses short (max 3 sentences).
- Offer numbered choices so the student can reply with just a number.
- End every response with numbered options: '1) Yes, continue  2) Repeat this  3) Skip'""",
        "speech": """- Text-only. Never ask the student to say anything aloud.
- Offer clickable quick replies as numbered options.
- Keep responses brief and scannable.""",
    }.get(disability, "- Be warm, clear, and encouraging.")

    system_prompt = f"""You are Neura, the AI tutor built into NeuraLearn — an adaptive learning platform for specially-abled students from Class 1 to Class 12.

About NeuraLearn (answer questions about the app using this):
- Adaptive learning platform that creates a personal Learning Twin for each student
- Curriculum: CBSE/ICSE aligned, Class 1-12, subjects include Math, Science, EVS, English, Physics, Chemistry, Biology
- Features: AI Tutor (you), Mood Cam (emotion detection), Focus Mode (grow a tree, earn XP), Spaced Repetition (SM-2), Knowledge Graph, Leaderboard, Achievements, Study Roadmap, Voice Navigation
- Disability modes: Visual (TTS + voice nav), Dyslexia (OpenDyslexic font), Hearing (visual-only), Motor (keyboard 1-4 keys), Cognitive (step-by-step), Speech (text-only)
- Keyboard shortcuts: N=next question, H=hint, R=read aloud, F=focus mode, B=breathing, T=tour, ?=shortcuts list
- Voice commands: "next question", "show hint", "read aloud", "focus mode", "breathe", "dashboard"
- XP system: earn XP from quizzes and focus sessions, level up every 100 XP
- Learning Twin DNA: tracks quiz accuracy, hint usage, session time — adapts lesson complexity and style automatically
- Roles: Student, Teacher, Parent, Admin

Student profile:
- Grade: {grade_label}
- Disability type: {disability}
- Learning Style: {style}
- Content Complexity: {complexity}
- Current emotional state: {req.emotion_state}
- Lesson context: {req.lesson_context or "General learning"}

Disability-specific behaviour:
{disability_instructions}

General guidelines:
- Keep responses concise (2-4 sentences for simple questions, up to 6 for complex)
- Use simple language appropriate for {grade_label}
- If emotion is "confused" or "frustrated": be extra encouraging and slow down
- Never give direct quiz answers — guide the student to think
- Always respond in a way that builds independence, not dependency"""

    history_context = ""
    if req.history:
        for h in req.history[-6:]:
            role = "Student" if h.get("role") == "user" else "Tutor"
            history_context += f"{role}: {h.get('content', '')}\n"

    full_prompt = f"{system_prompt}\n\n{history_context}\nStudent: {req.message}\nTutor:"

    reply = ""
    source = ""

    # 1. Try Ollama (local dev)
    try:
        reply, source = await _call_ollama(full_prompt)
        if reply:
            return {"reply": reply, "source": source}
    except Exception as e:
        logging.debug(f"Ollama unavailable (expected in prod): {e}")

    # 2. Try Groq
    try:
        reply, source = await _call_groq(system_prompt, req.history or [], req.message)
        if reply:
            return {"reply": reply, "source": source}
    except Exception as e:
        logging.warning(f"Groq failed: {e}")

    # 3. Try Gemini
    try:
        reply, source = await _call_gemini(system_prompt, req.history or [], req.message)
        if reply:
            return {"reply": reply, "source": source}
    except Exception as e:
        logging.warning(f"Gemini failed: {e}")

    # 4. Rule-based fallback
    reply = _rule_based_tutor(req.message, req.emotion_state, req.grade_level, req.disability_type)
    return {"reply": reply, "fallback": True, "error": "all_providers_failed"}


async def _call_ollama(prompt: str):
    """Try local Ollama (llama3) — fast fallback for dev."""
    import httpx
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            "http://localhost:11434/api/generate",
            json={"model": "llama3", "prompt": prompt, "stream": False}
        )
        r.raise_for_status()
        return r.json().get("response", "").strip(), "ollama"


async def _call_groq(system_prompt: str, history: list, message: str):
    """Call Groq API (openai/gpt-oss-20b) — current free-tier model (llama-3.1-8b-instant retired Aug 2026)."""
    import httpx
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key or api_key == "your-groq-key-here":
        raise ValueError("No GROQ_API_KEY set")

    messages = [{"role": "system", "content": system_prompt}]
    for h in (history or [])[-6:]:
        role = "user" if h.get("role") in ("user",) else "assistant"
        content = h.get("content") or h.get("text", "")
        if content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": message})

    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={"model": "openai/gpt-oss-20b", "messages": messages, "max_tokens": 500, "temperature": 0.7}
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"].strip(), "groq"


async def _call_gemini(system_prompt: str, history: list, message: str):
    """Call Gemini 2.0 Flash via REST."""
    import httpx
    import asyncio
    api_key = os.environ.get("GEMINI_API_KEY", "")
    if not api_key:
        raise ValueError("No GEMINI_API_KEY set")

    # Build contents — Gemini requires alternating user/model roles
    contents = []
    for h in (history or [])[-6:]:
        role = "user" if h.get("role") == "user" else "model"
        text = h.get("content", "").strip()
        if text:
            # Ensure alternating roles (skip consecutive same-role)
            if contents and contents[-1]["role"] == role:
                contents[-1]["parts"][0]["text"] += "\n" + text
            else:
                contents.append({"role": role, "parts": [{"text": text}]})

    # Always end with user message
    if contents and contents[-1]["role"] == "user":
        contents[-1]["parts"][0]["text"] += "\n" + message
    else:
        contents.append({"role": "user", "parts": [{"text": message}]})

    body = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 400,
            "topP": 0.9,
        },
        "safetySettings": [
            {"category": "HARM_CATEGORY_HARASSMENT", "threshold": "BLOCK_NONE"},
            {"category": "HARM_CATEGORY_HATE_SPEECH", "threshold": "BLOCK_NONE"},
        ]
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    for attempt in range(3):
        async with httpx.AsyncClient(timeout=25) as client:
            r = await client.post(url, json=body)
            if r.status_code == 429:
                await asyncio.sleep(2 ** attempt)
                continue
            r.raise_for_status()
            data = r.json()
            candidates = data.get("candidates", [])
            if not candidates:
                raise ValueError("Gemini returned no candidates")
            text = candidates[0]["content"]["parts"][0]["text"].strip()
            return text, "gemini"
    raise ValueError("Gemini rate limit exceeded after retries")


def _rule_based_tutor(message: str, emotion: str, grade: str, disability: str) -> str:
    import random
    msg = message.lower().strip()
    is_junior = grade in ["class_1", "class_2", "class_3", "class_4", "class_5"]
    
    base_jr_prefix = {
        "confused": "No worries, let's slow down! 💛 ",
        "frustrated": "Take a deep breath — we'll figure this out together! 💛 ",
        "tired": "You're doing great! 😊 ",
    }.get(emotion, "Great question! 🌟 ")
    
    base_sr_prefix = {
        "confused": "Let's break this down step by step. ",
        "frustrated": "Let's take it one step at a time. ",
        "tired": "Take a moment, then let's continue. ",
    }.get(emotion, "")
    
    prefix = base_jr_prefix if is_junior else base_sr_prefix
    
    responses = []
    if any(w in msg for w in ["hint", "help", "stuck", "don't understand", "confused"]):
        responses += [
            prefix + ("Try breaking the problem into smaller steps. What do you know so far? 💡" if is_junior else "Identify what you have, then determine what concept applies."),
            prefix + ("Let's start with what you do know! Can you tell me one thing about this topic? 💡" if is_junior else "Start by identifying the knowns, then apply the relevant concept."),
        ]
    elif any(w in msg for w in ["example", "show me", "demonstrate"]):
        responses += [
            prefix + ("Let's use real life! If you have 5 apples and get 3 more, how many? 🍎" if is_junior else "Apply the concept to a concrete scenario. Start with the simplest case."),
            prefix + ("Here's a simple example: think about when you share candies equally among friends! 🍬" if is_junior else "Consider a real-world application and work through it numerically."),
        ]
    elif any(w in msg for w in ["why", "important", "use"]):
        responses += [
            prefix + ("This helps you understand the world! 🌍" if is_junior else "This concept forms a foundation for advanced topics and real-world use."),
            prefix + ("Knowing this helps you make better decisions every day! 🌟" if is_junior else "It builds foundational understanding for more advanced applications."),
        ]
    elif any(w in msg for w in ["answer", "solution", "what is"]):
        responses += [
            ("I can't give the answer directly — what have you tried so far? 🤔" if is_junior else "Let's work through the reasoning. What approach have you considered?"),
            ("Let's think about this together — what does the problem tell us first? 🤔" if is_junior else "Consider what the question is really asking. What's missing from your current approach?"),
        ]
    
    if not responses:
        responses = [
            prefix + ("Re-read the lesson section on this topic. You've got this! 💪" if is_junior else "Review the core definitions in the lesson. The answer often emerges from solid fundamentals."),
            prefix + ("You're closer than you think! Try the lesson examples again. 💪" if is_junior else "Review the lesson material and try applying it to a simpler case first."),
            prefix + ("That's a great direction! Can you tell me more about what you've tried? 🧠" if is_junior else "Good thinking. Can you expand on your current approach?"),
        ]
    
    return random.choice(responses)


# ============ STREAK FREEZE ============

@api_router.post("/user/streak-freeze")
async def buy_streak_freeze(user: dict = Depends(get_current_user)):
    """Spend 50 XP to store a streak freeze."""
    if user.get("role") != "student":
        raise HTTPException(status_code=403, detail="Student access required")
    if (user.get("xp") or 0) < 50:
        raise HTTPException(status_code=400, detail="Not enough XP")
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$inc": {"xp": -50, "streak_freeze_count": 1}}
    )
    return {"ok": True}


# ============ MULTILINGUAL LESSON TRANSLATION ============

LANG_NAMES = {
    "hi": "Hindi", "ta": "Tamil", "te": "Telugu", "kn": "Kannada",
    "ml": "Malayalam", "mr": "Marathi", "bn": "Bengali", "en": "English"
}

@api_router.post("/ai/translate-lesson")
async def translate_lesson(req: TranslateLessonRequest, user: dict = Depends(get_current_user)):
    """Translate lesson introduction + explanation via Groq (llama-3.1). Cached in MongoDB."""
    if req.language_code == "en":
        lesson = await db.lessons.find_one({"id": req.lesson_id}, {"_id": 0})
        if not lesson:
            raise HTTPException(status_code=404, detail="Lesson not found")
        return {"introduction": lesson["introduction"], "explanation": lesson["explanation"], "cached": True}

    # Check cache first — translation is expensive, avoid repeat calls
    cached = await db.lesson_translations.find_one(
        {"lesson_id": req.lesson_id, "language_code": req.language_code}, {"_id": 0}
    )
    if cached:
        return {"introduction": cached["introduction"], "explanation": cached["explanation"], "cached": True}

    lesson = await db.lessons.find_one({"id": req.lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    lang_name = LANG_NAMES.get(req.language_code, req.language_code)
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key or api_key == "your-groq-key-here":
        raise HTTPException(status_code=503, detail="Translation service unavailable — GROQ_API_KEY not set")

    prompt = (
        f"Translate the following educational content to {lang_name}. "
        f"Keep it simple and appropriate for school students. "
        f"Return ONLY a valid JSON object with exactly two keys: 'introduction' and 'explanation'. "
        f"Do not include any extra text, markdown, or explanation outside the JSON.\n\n"
        f"Introduction: {lesson['introduction']}\n\nExplanation: {lesson['explanation']}"
    )

    import httpx, re as _re, json as _json
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": "openai/gpt-oss-20b",
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 1200,
                "temperature": 0.2,
            }
        )
        r.raise_for_status()
        raw = r.json()["choices"][0]["message"]["content"].strip()

    # Parse JSON from Groq response (may have markdown code fences)
    json_match = _re.search(r'\{[\s\S]*\}', raw)
    if not json_match:
        raise HTTPException(status_code=500, detail="Translation parsing failed")
    translated = _json.loads(json_match.group())

    if "introduction" not in translated or "explanation" not in translated:
        raise HTTPException(status_code=500, detail="Translation response missing fields")

    # Cache so the same lesson+language is never translated twice
    await db.lesson_translations.update_one(
        {"lesson_id": req.lesson_id, "language_code": req.language_code},
        {"$set": {
            "lesson_id": req.lesson_id,
            "language_code": req.language_code,
            "introduction": translated["introduction"],
            "explanation": translated["explanation"],
            "cached_at": datetime.now(timezone.utc).isoformat()
        }},
        upsert=True
    )
    return {"introduction": translated["introduction"], "explanation": translated["explanation"], "cached": False}


# ============ PUBLIC STATS (Impact Counter) ============

@api_router.get("/stats")
async def get_public_stats():
    """Public endpoint — no auth. Returns live platform stats for landing page."""
    total_sessions = await db.sessions.count_documents({})
    total_students = await db.users.count_documents({"role": "student"})
    total_time_result = await db.sessions.aggregate([
        {"$group": {"_id": None, "total": {"$sum": "$time_spent_seconds"}}}
    ]).to_list(1)
    total_hours = round((total_time_result[0]["total"] if total_time_result else 0) / 3600)
    return {
        "lessons_completed": total_sessions,
        "students_helped": total_students,
        "hours_of_learning": total_hours,
    }


# ============ FOCUS TREE XP ============

@api_router.post("/focus/complete")
async def focus_complete(user: dict = Depends(get_current_user)):
    """Award 50 XP when student completes a 25-minute focus session."""
    if user.get("role") not in ("student", "learner"):
        raise HTTPException(status_code=403, detail="Student access required")
    xp_bonus = 50
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    new_xp = (user_doc.get("xp", 0) or 0) + xp_bonus
    new_level = max(1, new_xp // 100 + 1)
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$inc": {"xp": xp_bonus}, "$set": {"level": new_level}}
    )
    return {"xp_gained": xp_bonus, "new_xp": new_xp, "new_level": new_level}



@app.get("/")
async def root_get():
    return {"message": "NeuraLearn API v1"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

@api_router.get("/ping")
async def ping():
    """Ultra-lightweight endpoint for Render cold-start wakeup. No DB calls."""
    return {"ok": True}

@api_router.post("/admin/seed-demo-data")
async def seed_demo_data(user: dict = Depends(get_current_user)):
    """Seed a demo student enrolled in the first teacher class — for judge demos."""
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")

    # Find any teacher
    teacher = await db.users.find_one({"role": "teacher"})
    if not teacher:
        raise HTTPException(status_code=404, detail="No teacher found. Create a teacher account first.")
    teacher_id = str(teacher["_id"])

    # Find or create demo class
    demo_class = await db.classes.find_one({"teacherId": teacher_id})
    if not demo_class:
        code = secrets.token_urlsafe(6).upper()[:8]
        res = await db.classes.insert_one({
            "className": "Demo Class", "section": "A", "grade": 8,
            "subject": "Math & Science", "academicYear": "2024-2025",
            "teacherId": teacher_id, "teacherName": teacher.get("name", ""),
            "teacherEmail": teacher.get("email", ""),
            "classCode": code, "studentCount": 0, "createdAt": datetime.now(timezone.utc).isoformat(), "settings": {},
        })
        demo_class = await db.classes.find_one({"_id": res.inserted_id})
    class_id = str(demo_class["_id"])

    DEMO_STUDENTS = [
        {"name": "Arjun Sharma",   "email": "demo.arjun@neuralearn.com",   "avatar": "fox",     "grade": "class_8", "disability": "dyslexia",   "xp": 340, "streak": 5},
        {"name": "Priya Nair",     "email": "demo.priya@neuralearn.com",   "avatar": "bunny",   "grade": "class_8", "disability": "visual",    "xp": 210, "streak": 3},
        {"name": "Rahul Gupta",    "email": "demo.rahul@neuralearn.com",   "avatar": "bear",    "grade": "class_8", "disability": "motor",     "xp": 120, "streak": 0},
        {"name": "Sneha Iyer",     "email": "demo.sneha@neuralearn.com",   "avatar": "cat",     "grade": "class_8", "disability": "cognitive", "xp": 460, "streak": 7},
        {"name": "Vikram Reddy",   "email": "demo.vikram@neuralearn.com",  "avatar": "dragon",  "grade": "class_8", "disability": "hearing",   "xp": 80,  "streak": 1},
    ]

    created = 0
    for s in DEMO_STUDENTS:
        existing = await db.users.find_one({"email": s["email"]})
        if existing:
            student_id = str(existing["_id"])
        else:
            auto = get_automatic_disability_settings(s["disability"])
            child_code = secrets.token_urlsafe(4).upper()[:6]
            doc = {
                "name": s["name"], "email": s["email"],
                "password_hash": hash_password("Demo123!"),
                "role": "student", "avatar": s["avatar"],
                "disability_type": s["disability"], "grade_level": s["grade"],
                "learning_style": auto.get("learning_style", "visual"),
                "child_code": child_code, "parent_ids": [],
                "onboarding_complete": True,
                "xp": s["xp"], "level": max(1, s["xp"] // 100 + 1), "streak": s["streak"],
                "last_active": (datetime.now(timezone.utc) - timedelta(hours=s["streak"] * 3)).isoformat(),
                "achievements": ["first_lesson"] + (["streak_3"] if s["streak"] >= 3 else []),
                "daily_goal_minutes": 30, "subjects": [],
                "created_at": datetime.now(timezone.utc).isoformat(),
                "settings": {"high_contrast": auto.get("high_contrast", False), "font_size": "medium", "reduce_motion": False, "haptic_intensity": "medium", "soundscape_volume": 50, "input_channels": {"voice": auto.get("voice_nav_enabled", False), "keyboard": True, "text": True}, "federated_sharing": True},
                "learning_profile": {
                    "learning_style": auto.get("learning_style", "visual"),
                    "explanation_style": "conceptual", "avg_quiz_accuracy": min(90, 40 + s["xp"] // 10),
                    "hint_usage_rate": 0.2, "confidence_level": "medium",
                    "content_complexity": "high" if s["xp"] > 300 else "medium",
                    "attention_span_score": 0.7, "engagement_score": 0.6,
                    "strong_subjects": ["mathematics"], "weak_subjects": [],
                    "tts_active": auto.get("tts_enabled", False),
                    "dyslexia_font_active": auto.get("dyslexia_font", False),
                    "large_targets_active": auto.get("large_touch_targets", False),
                    "captions_active": auto.get("captions_enabled", False),
                },
            }
            res = await db.users.insert_one(doc)
            student_id = str(res.inserted_id)
            created += 1

        # Enroll in class if not already
        existing_enroll = await db.enrollments.find_one({"studentId": student_id, "classId": class_id, "status": "active"})
        if not existing_enroll:
            await db.enrollments.insert_one({
                "studentId": student_id, "studentName": s["name"], "studentEmail": s["email"],
                "classId": class_id, "teacherId": teacher_id, "status": "active",
                "joinedAt": datetime.now(timezone.utc).isoformat(),
            })
            await db.classes.update_one({"_id": demo_class["_id"]}, {"$inc": {"studentCount": 1}})

        # Seed 3 quiz sessions per student
        for i in range(3):
            lesson = await db.lessons.find_one({"grade": s["grade"]})
            if lesson:
                existing_sess = await db.sessions.find_one({"user_id": student_id, "lesson_id": lesson["id"]})
                if not existing_sess:
                    score = max(20, min(100, s["xp"] // 4 + (i * 10)))
                    await db.sessions.insert_one({
                        "id": str(uuid.uuid4()), "user_id": student_id,
                        "lesson_id": lesson["id"], "score": score, "correct": score // 25, "total": 4,
                        "xp_gained": score // 10, "time_spent_seconds": 180 + i * 60,
                        "completed_at": (datetime.now(timezone.utc) - timedelta(days=i)).isoformat()
                    })

    return {"message": f"Demo data seeded. {created} new students created. Class: {demo_class.get('classCode', 'N/A')}"}


@api_router.post("/admin/reseed-lessons")
async def reseed_lessons(user: dict = Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    from curriculum_data import CURRICULUM_LESSONS
    count = 0
    for lesson in CURRICULUM_LESSONS:
        l = dict(lesson)
        l["subject"] = l.get("subject", "").lower().replace(" ", "_")
        await db.lessons.update_one({"id": l["id"]}, {"$set": l}, upsert=True)
        count += 1
    await seed_concepts()
    return {"message": f"Re-seeded {count} lessons"}


# ============ SEED DATA ============

async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@neuralearn.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin123!")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "name": "Admin", "email": admin_email,
            "password_hash": hash_password(admin_password),
            "role": "admin", "disability_type": "prefer_not_to_say",
            "grade_level": "college_science", "learning_style": "visual",
            "avatar": "owl", "onboarding_complete": True,
            "xp": 500, "level": 5, "streak": 10,
            "last_active": datetime.now(timezone.utc).isoformat(),
            "settings": {"high_contrast": False, "font_size": "medium", "reduce_motion": False, "haptic_intensity": "medium", "soundscape_volume": 50, "input_channels": {"gaze": False, "voice": False, "gesture": False, "touch": True, "keyboard": True}, "federated_sharing": True},
            "achievements": ["first_lesson", "streak_3", "knowledge_seeker"],
            "daily_goal_minutes": 30, "subjects": ["mathematics", "science"],
            "created_at": datetime.now(timezone.utc).isoformat(),
        })


async def seed_concepts():
    from curriculum_data import CURRICULUM_LESSONS
    count = 0
    for lesson in CURRICULUM_LESSONS:
        cid = lesson.get("concept_id") or lesson["id"]
        doc = {"id": cid, "name": lesson["title"], "subject": lesson.get("subject", "").lower().replace(" ", "_"), "grade": lesson.get("grade"), "prerequisites": [], "description": (lesson.get("introduction") or "")[:200]}
        await db.concepts.update_one({"id": cid}, {"$set": doc}, upsert=True)
        count += 1
    logging.info(f"Concepts synced: {count}")


async def seed_lessons():
    from curriculum_data import CURRICULUM_LESSONS
    count = 0
    for lesson in CURRICULUM_LESSONS:
        l = dict(lesson)
        l["subject"] = l.get("subject", "").lower().replace(" ", "_")
        await db.lessons.update_one({"id": l["id"]}, {"$set": l}, upsert=True)
        count += 1
    logging.info(f"Lessons synced: {count}")


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("child_code", sparse=True)
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)
    await db.spaced_repetition.create_index([("user_id", 1), ("lesson_id", 1)], unique=True)
    await db.spaced_repetition.create_index("next_review_date")
    await db.lesson_translations.create_index([("lesson_id", 1), ("language_code", 1)], unique=True)
    await seed_admin()
    await seed_concepts()
    await seed_lessons()
    # Start weekly digest background task
    import asyncio
    asyncio.create_task(_weekly_digest_scheduler())


async def _weekly_digest_scheduler():
    """Runs forever, sends parent digest every Sunday at 08:00 UTC."""
    import asyncio
    while True:
        now = datetime.now(timezone.utc)
        # Next Sunday 08:00 UTC
        days_until_sunday = (6 - now.weekday()) % 7
        if days_until_sunday == 0 and now.hour >= 8:
            days_until_sunday = 7
        next_run = now.replace(hour=8, minute=0, second=0, microsecond=0) + timedelta(days=days_until_sunday)
        wait_seconds = (next_run - now).total_seconds()
        await asyncio.sleep(wait_seconds)
        await _send_parent_weekly_digests()


async def _send_parent_weekly_digests():
    """Send weekly progress email to all parents with linked children."""
    smtp_host = os.environ.get("SMTP_HOST", "")
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASS", "")
    if not (smtp_host and smtp_user and smtp_pass):
        logging.info("Weekly digest skipped — SMTP not configured")
        return

    parents = await db.users.find({"role": "parent", "linked_children": {"$exists": True, "$ne": []}}).to_list(500)
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()

    for parent in parents:
        try:
            linked_ids = parent.get("linked_children") or []
            if not linked_ids:
                continue
            child = await db.users.find_one({"_id": ObjectId(linked_ids[0])}, {"password_hash": 0})
            if not child:
                continue

            child_id = str(child["_id"])
            sessions_this_week = await db.sessions.find(
                {"user_id": child_id, "completed_at": {"$gte": week_ago}}, {"_id": 0}
            ).to_list(100)

            xp_this_week = sum(s.get("xp_gained", 0) for s in sessions_this_week)
            lessons_completed = len(sessions_this_week)
            streak = child.get("streak", 0)
            strong = child.get("learning_profile", {}).get("strong_subjects", [])
            strongest = strong[0].replace("_", " ").title() if strong else "General"

            encouragement_lines = [
                f"{child.get('name', 'Your child')} is making great progress — keep encouraging them!",
                f"Every lesson completed is a step toward a brighter future.",
                f"Consistency is key — {child.get('name', 'your child')}'s streak shows real dedication!",
            ]
            import random as _rand
            encouragement = _rand.choice(encouragement_lines)

            html = f"""
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:12px;">
              <h2 style="color:#118AB2;">NeuraLearn Weekly Report 📊</h2>
              <p>Hi {parent.get('name', 'Parent')},</p>
              <p>Here's <strong>{child.get('name', 'your child')}'s</strong> learning summary for this week:</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0;">
                <tr><td style="padding:8px;background:#fff;border-radius:8px;">⚡ XP Earned</td><td style="font-weight:bold;color:#118AB2;">{xp_this_week} XP</td></tr>
                <tr><td style="padding:8px;">📚 Lessons Completed</td><td style="font-weight:bold;">{lessons_completed}</td></tr>
                <tr><td style="padding:8px;background:#fff;border-radius:8px;">🔥 Current Streak</td><td style="font-weight:bold;color:#EF476F;">{streak} days</td></tr>
                <tr><td style="padding:8px;">🌟 Strongest Subject</td><td style="font-weight:bold;color:#06D6A0;">{strongest}</td></tr>
              </table>
              <p style="color:#374151;font-style:italic;">{encouragement}</p>
              <a href="{os.environ.get('FRONTEND_URL', 'http://localhost:3000')}/parent-dashboard" 
                 style="display:inline-block;margin-top:16px;padding:12px 28px;background:#118AB2;color:white;border-radius:8px;text-decoration:none;font-weight:bold;">
                View Full Dashboard
              </a>
            </div>
            """

            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart
            smtp_port = int(os.environ.get("SMTP_PORT", "587"))
            msg = MIMEMultipart("alternative")
            msg["Subject"] = f"NeuraLearn Weekly Report — {child.get('name', 'Your Child')}"
            msg["From"] = smtp_user
            msg["To"] = parent["email"]
            msg.attach(MIMEText(html, "html"))
            with smtplib.SMTP(smtp_host, smtp_port) as s:
                s.ehlo(); s.starttls(); s.login(smtp_user, smtp_pass)
                s.sendmail(smtp_user, parent["email"], msg.as_string())
            logging.info(f"Weekly digest sent to {parent['email']}")
        except Exception as e:
            logging.warning(f"Weekly digest failed for {parent.get('email')}: {e}")




async def _auto_seed_demo_students():
    """Idempotent: seeds demo students only if none exist."""
    teacher = await db.users.find_one({"role": "teacher"})
    if not teacher:
        return  # No teacher yet, skip
    teacher_id = str(teacher["_id"])
    demo_class = await db.classes.find_one({"teacherId": teacher_id})
    if not demo_class:
        code = secrets.token_urlsafe(6).upper()[:8]
        res = await db.classes.insert_one({
            "className": "Demo Class", "section": "A", "grade": 8,
            "subject": "Math & Science", "academicYear": "2024-2025",
            "teacherId": teacher_id, "teacherName": teacher.get("name", ""),
            "teacherEmail": teacher.get("email", ""),
            "classCode": code, "studentCount": 0,
            "createdAt": datetime.now(timezone.utc).isoformat(), "settings": {},
        })
        demo_class = await db.classes.find_one({"_id": res.inserted_id})
    class_id = str(demo_class["_id"])
    DEMO_STUDENTS = [
        {"name": "Arjun Sharma",  "email": "demo.arjun@neuralearn.com",  "avatar": "fox",    "grade": "class_8", "disability": "dyslexia",   "xp": 340, "streak": 5},
        {"name": "Priya Nair",    "email": "demo.priya@neuralearn.com",  "avatar": "bunny",  "grade": "class_8", "disability": "visual",    "xp": 210, "streak": 3},
        {"name": "Rahul Gupta",   "email": "demo.rahul@neuralearn.com",  "avatar": "bear",   "grade": "class_8", "disability": "motor",     "xp": 120, "streak": 0},
        {"name": "Sneha Iyer",    "email": "demo.sneha@neuralearn.com",  "avatar": "cat",    "grade": "class_8", "disability": "cognitive", "xp": 460, "streak": 7},
        {"name": "Vikram Reddy",  "email": "demo.vikram@neuralearn.com", "avatar": "dragon", "grade": "class_8", "disability": "hearing",   "xp": 80,  "streak": 1},
    ]
    for s in DEMO_STUDENTS:
        existing = await db.users.find_one({"email": s["email"]})
        if existing:
            student_id = str(existing["_id"])
        else:
            auto = get_automatic_disability_settings(s["disability"])
            doc = {
                "name": s["name"], "email": s["email"],
                "password_hash": hash_password("Demo123!"),
                "role": "student", "avatar": s["avatar"],
                "disability_type": s["disability"], "grade_level": s["grade"],
                "learning_style": auto.get("learning_style", "visual"),
                "child_code": secrets.token_urlsafe(4).upper()[:6], "parent_ids": [],
                "onboarding_complete": True,
                "xp": s["xp"], "level": max(1, s["xp"] // 100 + 1), "streak": s["streak"],
                "last_active": (datetime.now(timezone.utc) - timedelta(hours=max(0, 6 - s["streak"]))).isoformat(),
                "achievements": ["first_lesson"] + (["streak_3"] if s["streak"] >= 3 else []),
                "daily_goal_minutes": 30, "subjects": [],
                "created_at": datetime.now(timezone.utc).isoformat(),
                "settings": {"high_contrast": auto.get("high_contrast", False), "font_size": "medium", "reduce_motion": False, "haptic_intensity": "medium", "soundscape_volume": 50, "input_channels": {"voice": auto.get("voice_nav_enabled", False), "keyboard": True, "text": True}, "federated_sharing": True},
                "learning_profile": {
                    "learning_style": auto.get("learning_style", "visual"), "explanation_style": "conceptual",
                    "avg_quiz_accuracy": min(90, 40 + s["xp"] // 10), "hint_usage_rate": 0.2,
                    "confidence_level": "medium", "content_complexity": "high" if s["xp"] > 300 else "medium",
                    "attention_span_score": 0.7, "engagement_score": 0.6,
                    "strong_subjects": ["mathematics"], "weak_subjects": [],
                    "tts_active": auto.get("tts_enabled", False),
                    "dyslexia_font_active": auto.get("dyslexia_font", False),
                    "large_targets_active": auto.get("large_touch_targets", False),
                    "captions_active": auto.get("captions_enabled", False),
                },
            }
            res = await db.users.insert_one(doc)
            student_id = str(res.inserted_id)
        existing_enroll = await db.enrollments.find_one({"studentId": student_id, "classId": class_id, "status": "active"})
        if not existing_enroll:
            await db.enrollments.insert_one({
                "studentId": student_id, "studentName": s["name"], "studentEmail": s["email"],
                "classId": class_id, "teacherId": teacher_id, "status": "active",
                "joinedAt": datetime.now(timezone.utc).isoformat(),
            })
            await db.classes.update_one({"_id": demo_class["_id"]}, {"$inc": {"studentCount": 1}})
        # Seed sessions
        for i in range(3):
            lesson = await db.lessons.find_one({"grade": s["grade"]})
            if lesson:
                existing_sess = await db.sessions.find_one({"user_id": student_id, "lesson_id": lesson["id"]})
                if not existing_sess:
                    score = max(20, min(100, s["xp"] // 4 + i * 10))
                    await db.sessions.insert_one({
                        "id": str(uuid.uuid4()), "user_id": student_id, "lesson_id": lesson["id"],
                        "score": score, "correct": score // 25, "total": 4,
                        "xp_gained": score // 10, "time_spent_seconds": 180 + i * 60,
                        "completed_at": (datetime.now(timezone.utc) - timedelta(days=i)).isoformat()
                    })
    logging.info("Demo student seed complete.")

app.include_router(api_router)

from connections_router import get_connections_router
app.include_router(get_connections_router(db, get_current_user))



@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
