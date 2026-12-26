from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from asyncpg import UniqueViolationError
from fastapi import APIRouter, HTTPException, Depends, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from apis.schema import SignupModel, LoginModel
from core.config import setting
from database_config.database import get_pool


auth_router = APIRouter(tags = ["auth"])
password_hasher = PasswordHasher()
token_algorithm = "HS256"
token_lifetime = timedelta(hours = 24)
bearer = HTTPBearer(auto_error = False)
cookie = {"key": "token", "path": "/api", "httponly": True, "secure": True, "samesite": "strict"}

def create_access_token(id):
    expires = datetime.now(timezone.utc) + token_lifetime
    encode = {"user_id": id, "exp": expires}
    return jwt.encode(encode, algorithm = token_algorithm, key = setting.SECRET_KEY)

def start_session(response, id):
    token = create_access_token(id)
    response.set_cookie(value = token, max_age = int(token_lifetime.total_seconds()), **cookie)
    return {"token": token}

async def get_current_user(request: Request, credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    # MCP clients send a bearer token, the web app sends the cookie
    token = credentials.credentials if credentials else request.cookies.get(cookie["key"])
    if token is None:
        raise HTTPException(
            status_code = 401,
            detail = "Not authenticated",
            headers = {"WWW-Authenticate": "Bearer"}
        )
    try:
        payload = jwt.decode(token, setting.SECRET_KEY, algorithms = [token_algorithm])
        user_id: int = payload.get("user_id")
        if user_id is None:
            raise HTTPException(
                status_code = 401,
                detail = "Could not validate user"
            )
        return {"user_id": user_id, "token": token, "exp": payload.get("exp")}
    except JWTError:
        raise HTTPException(
            status_code = 401,
            detail = "Could not validate user"
        )

@auth_router.post("/signup")
async def signup(user: SignupModel, response: Response):
    hash_password = await run_in_threadpool(password_hasher.hash, user.password)
    try:
        async with get_pool().acquire() as conn:
            async with conn.transaction():
                id = await conn.fetchval(
                    "INSERT INTO twiggy.users (email, password, is_eval) \
                    VALUES($1, $2, $3) RETURNING id", user.email, hash_password, False
                )
                await conn.execute(
                    "INSERT INTO twiggy.profiles(id, name, address, city, diet, allergens, budget)\
                    VALUES($1, $2, $3, $4, $5, $6, $7)", id, user.name, user.address, user.city, user.diet, user.allergens, user.budget
                )
    except UniqueViolationError:
        raise HTTPException(
            status_code = 409,
            detail = "Email already registered"
        )
    return start_session(response, id)

@auth_router.post("/login")
async def login(user: LoginModel, response: Response):
    async with get_pool().acquire() as conn:
        fetched_val = await conn.fetchrow(
            "SELECT id, password FROM twiggy.users \
            WHERE email = $1", user.email
        )
    if not fetched_val or not fetched_val["password"]:
        raise HTTPException(
            status_code = 401,
            detail = "Invalid email or password"
        )
    try:
        await run_in_threadpool(password_hasher.verify, fetched_val["password"], user.password)
    except VerifyMismatchError:
        raise HTTPException(
            status_code = 401,
            detail = "Invalid email or password"
        )
    return start_session(response, fetched_val["id"])

@auth_router.post("/logout")
async def logout(response: Response):
    response.delete_cookie(**cookie)
    return {"session": "ended"}
