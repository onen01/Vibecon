from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class AIProxyRequest(BaseModel):
    system_prompt: str
    user_message: str

class AIProxyResponse(BaseModel):
    text: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks

@api_router.post("/ai/proxy", response_model=AIProxyResponse)
async def ai_proxy(request: AIProxyRequest):
    """Proxy endpoint for Claude AI calls — avoids browser CORS restrictions."""
    from fastapi import HTTPException
    api_key = os.environ.get('EMERGENT_LLM_KEY')
    session_id = str(uuid.uuid4())

    try:
        chat = LlmChat(
            api_key=api_key,
            session_id=session_id,
            system_message=request.system_prompt,
        ).with_model("anthropic", "claude-4-sonnet-20250514")

        user_msg = UserMessage(text=request.user_message)
        response_text = await chat.send_message(user_msg)

        logger.info(f"[AI proxy] session={session_id} response_len={len(response_text)}")
        return AIProxyResponse(text=response_text)
    except Exception as e:
        error_msg = str(e)
        logger.error(f"[AI proxy] FAILED session={session_id}: {error_msg}")
        if "Budget has been exceeded" in error_msg or "budget" in error_msg.lower():
            raise HTTPException(status_code=402, detail="AI key budget exhausted. Go to Profile → Universal Key → Add Balance.")
        raise HTTPException(status_code=500, detail=f"AI call failed: {error_msg}")

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()