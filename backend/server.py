from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'fiber_racce_db')]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'fiber-racce-secret-key-2024-very-secure')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI(title="Fiber Racce API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class Coordinate(BaseModel):
    latitude: float
    longitude: float
    altitude: Optional[float] = None
    timestamp: Optional[datetime] = None

class EquipmentNode(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str  # joint, splice, dwdm, ola, custom
    custom_name: Optional[str] = None
    location: Coordinate
    is_underground: bool
    fiber_type: str  # 12F, 24F, 48F, 48+8F
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class FiberLinkCreate(BaseModel):
    link_id: str
    start_location: Coordinate
    end_location: Optional[Coordinate] = None
    route_points: List[Coordinate] = []
    equipment_nodes: List[EquipmentNode] = []
    is_underground: bool = False
    fiber_type: str = "12F"
    total_fiber: int = 0
    usable_fiber: int = 0
    available_fiber: int = 0
    existing_loss: Optional[float] = None
    is_completed: bool = False
    description: Optional[str] = None

class FiberLink(FiberLinkCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class FiberLinkUpdate(BaseModel):
    link_id: Optional[str] = None
    start_location: Optional[Coordinate] = None
    end_location: Optional[Coordinate] = None
    route_points: Optional[List[Coordinate]] = None
    equipment_nodes: Optional[List[EquipmentNode]] = None
    is_underground: Optional[bool] = None
    fiber_type: Optional[str] = None
    total_fiber: Optional[int] = None
    usable_fiber: Optional[int] = None
    available_fiber: Optional[int] = None
    existing_loss: Optional[float] = None
    is_completed: Optional[bool] = None
    description: Optional[str] = None

class DataImport(BaseModel):
    links: List[Dict[str, Any]]

# ==================== AUTH HELPERS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"id": user_id})
    if user is None:
        raise credentials_exception
    return user

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "password_hash": get_password_hash(user_data.password),
        "created_at": datetime.utcnow(),
        "is_admin": False
    }
    await db.users.insert_one(user)
    
    # Generate token
    access_token = create_access_token(data={"sub": user_id})
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse(
            id=user_id,
            email=user_data.email,
            name=user_data.name,
            created_at=user["created_at"]
        )
    )

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(data={"sub": user["id"]})
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse(
            id=user["id"],
            email=user["email"],
            name=user["name"],
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user["name"],
        created_at=current_user["created_at"]
    )

# ==================== FIBER LINK ROUTES ====================

@api_router.post("/links", response_model=FiberLink)
async def create_link(link_data: FiberLinkCreate, current_user: dict = Depends(get_current_user)):
    link = FiberLink(
        **link_data.dict(),
        user_id=current_user["id"]
    )
    await db.links.insert_one(link.dict())
    return link

@api_router.get("/links", response_model=List[FiberLink])
async def get_links(current_user: dict = Depends(get_current_user)):
    links = await db.links.find({"user_id": current_user["id"]}).to_list(1000)
    return [FiberLink(**link) for link in links]

@api_router.get("/links/{link_id}", response_model=FiberLink)
async def get_link(link_id: str, current_user: dict = Depends(get_current_user)):
    link = await db.links.find_one({"id": link_id, "user_id": current_user["id"]})
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    return FiberLink(**link)

@api_router.put("/links/{link_id}", response_model=FiberLink)
async def update_link(link_id: str, link_data: FiberLinkUpdate, current_user: dict = Depends(get_current_user)):
    link = await db.links.find_one({"id": link_id, "user_id": current_user["id"]})
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    
    update_data = {k: v for k, v in link_data.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.links.update_one({"id": link_id}, {"$set": update_data})
    updated_link = await db.links.find_one({"id": link_id})
    return FiberLink(**updated_link)

@api_router.delete("/links/{link_id}")
async def delete_link(link_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.links.delete_one({"id": link_id, "user_id": current_user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Link not found")
    return {"message": "Link deleted successfully"}

# ==================== EXPORT/IMPORT ROUTES ====================

@api_router.get("/export/kml/{link_id}")
async def export_link_kml(link_id: str, current_user: dict = Depends(get_current_user)):
    link = await db.links.find_one({"id": link_id, "user_id": current_user["id"]})
    if not link:
        raise HTTPException(status_code=404, detail="Link not found")
    
    kml_content = generate_kml(FiberLink(**link))
    return {"kml": kml_content, "filename": f"{link['link_id']}.kml"}

@api_router.get("/export/all")
async def export_all_data(current_user: dict = Depends(get_current_user)):
    links = await db.links.find({"user_id": current_user["id"]}).to_list(1000)
    # Convert datetime objects for JSON serialization
    for link in links:
        for key, value in link.items():
            if isinstance(value, datetime):
                link[key] = value.isoformat()
            if key == 'route_points' and isinstance(value, list):
                for point in value:
                    if isinstance(point.get('timestamp'), datetime):
                        point['timestamp'] = point['timestamp'].isoformat()
            if key == 'equipment_nodes' and isinstance(value, list):
                for node in value:
                    if isinstance(node.get('created_at'), datetime):
                        node['created_at'] = node['created_at'].isoformat()
                    if node.get('location') and isinstance(node['location'].get('timestamp'), datetime):
                        node['location']['timestamp'] = node['location']['timestamp'].isoformat()
    return {"links": links}

@api_router.post("/import")
async def import_data(data: DataImport, current_user: dict = Depends(get_current_user)):
    imported_count = 0
    for link_data in data.links:
        # Update user_id to current user
        link_data["user_id"] = current_user["id"]
        link_data["id"] = str(uuid.uuid4())  # Generate new ID
        
        # Convert ISO strings back to datetime
        if "created_at" in link_data and isinstance(link_data["created_at"], str):
            link_data["created_at"] = datetime.fromisoformat(link_data["created_at"].replace('Z', '+00:00'))
        if "updated_at" in link_data and isinstance(link_data["updated_at"], str):
            link_data["updated_at"] = datetime.fromisoformat(link_data["updated_at"].replace('Z', '+00:00'))
        
        await db.links.insert_one(link_data)
        imported_count += 1
    
    return {"message": f"Imported {imported_count} links successfully"}

# ==================== ADMIN ROUTES ====================

@api_router.get("/admin/links", response_model=List[FiberLink])
async def get_all_links(current_user: dict = Depends(get_current_user)):
    # Check if admin (for now, allow all authenticated users to view)
    links = await db.links.find().to_list(1000)
    return [FiberLink(**link) for link in links]

@api_router.get("/admin/users")
async def get_all_users(current_user: dict = Depends(get_current_user)):
    users = await db.users.find().to_list(1000)
    return [UserResponse(
        id=u["id"],
        email=u["email"],
        name=u["name"],
        created_at=u["created_at"]
    ) for u in users]

@api_router.get("/admin/stats")
async def get_stats(current_user: dict = Depends(get_current_user)):
    total_users = await db.users.count_documents({})
    total_links = await db.links.count_documents({})
    completed_links = await db.links.count_documents({"is_completed": True})
    
    return {
        "total_users": total_users,
        "total_links": total_links,
        "completed_links": completed_links,
        "active_links": total_links - completed_links
    }

# ==================== KML GENERATOR ====================

def generate_kml(link: FiberLink) -> str:
    """Generate KML content for a fiber link"""
    
    # Build coordinates string for the route line
    coords_parts = []
    
    # Start location
    if link.start_location:
        coords_parts.append(f"{link.start_location.longitude},{link.start_location.latitude},{link.start_location.altitude or 0}")
    
    # Route points
    for point in link.route_points:
        coords_parts.append(f"{point.longitude},{point.latitude},{point.altitude or 0}")
    
    # End location
    if link.end_location:
        coords_parts.append(f"{link.end_location.longitude},{link.end_location.latitude},{link.end_location.altitude or 0}")
    
    coordinates = " ".join(coords_parts)
    
    # Build equipment placemarks
    equipment_placemarks = ""
    for node in link.equipment_nodes:
        icon_url = get_equipment_icon(node.type)
        placemark_name = node.custom_name if node.custom_name else node.type.upper()
        description = f"""
        Type: {node.type}
        Fiber Type: {node.fiber_type}
        Position: {'Underground' if node.is_underground else 'Overhead'}
        {f'Description: {node.description}' if node.description else ''}
        """
        equipment_placemarks += f"""
        <Placemark>
            <name>{placemark_name}</name>
            <description><![CDATA[{description}]]></description>
            <Style>
                <IconStyle>
                    <Icon><href>{icon_url}</href></Icon>
                    <scale>1.2</scale>
                </IconStyle>
            </Style>
            <Point>
                <coordinates>{node.location.longitude},{node.location.latitude},{node.location.altitude or 0}</coordinates>
            </Point>
        </Placemark>
        """
    
    # Line style based on underground/overhead
    line_color = "ff0000ff" if link.is_underground else "ff00ff00"  # Red for underground, Green for overhead
    
    kml = f"""<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
    <Document>
        <name>{link.link_id}</name>
        <description>
            Fiber Type: {link.fiber_type}
            Total Fiber: {link.total_fiber}
            Usable Fiber: {link.usable_fiber}
            Available Fiber: {link.available_fiber}
            Existing Loss: {link.existing_loss or 'N/A'} dB
            Status: {'Completed' if link.is_completed else 'In Progress'}
        </description>
        
        <Style id="fiberRoute">
            <LineStyle>
                <color>{line_color}</color>
                <width>3</width>
            </LineStyle>
        </Style>
        
        <Style id="startPoint">
            <IconStyle>
                <color>ff00ff00</color>
                <scale>1.5</scale>
                <Icon><href>http://maps.google.com/mapfiles/kml/paddle/go.png</href></Icon>
            </IconStyle>
        </Style>
        
        <Style id="endPoint">
            <IconStyle>
                <color>ff0000ff</color>
                <scale>1.5</scale>
                <Icon><href>http://maps.google.com/mapfiles/kml/paddle/stop.png</href></Icon>
            </IconStyle>
        </Style>
        
        <Placemark>
            <name>Start: {link.link_id}</name>
            <styleUrl>#startPoint</styleUrl>
            <Point>
                <coordinates>{link.start_location.longitude},{link.start_location.latitude},{link.start_location.altitude or 0}</coordinates>
            </Point>
        </Placemark>
        
        {f'''<Placemark>
            <name>End: {link.link_id}</name>
            <styleUrl>#endPoint</styleUrl>
            <Point>
                <coordinates>{link.end_location.longitude},{link.end_location.latitude},{link.end_location.altitude or 0}</coordinates>
            </Point>
        </Placemark>''' if link.end_location else ''}
        
        <Placemark>
            <name>Fiber Route - {link.link_id}</name>
            <styleUrl>#fiberRoute</styleUrl>
            <LineString>
                <extrude>1</extrude>
                <tessellate>1</tessellate>
                <altitudeMode>clampToGround</altitudeMode>
                <coordinates>{coordinates}</coordinates>
            </LineString>
        </Placemark>
        
        {equipment_placemarks}
        
    </Document>
</kml>"""
    
    return kml

def get_equipment_icon(equipment_type: str) -> str:
    icons = {
        "joint": "http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png",
        "splice": "http://maps.google.com/mapfiles/kml/shapes/placemark_square.png",
        "dwdm": "http://maps.google.com/mapfiles/kml/shapes/electronics.png",
        "ola": "http://maps.google.com/mapfiles/kml/shapes/ranger_station.png",
        "custom": "http://maps.google.com/mapfiles/kml/shapes/info.png"
    }
    return icons.get(equipment_type, icons["custom"])

# ==================== ROOT ROUTE ====================

@api_router.get("/")
async def root():
    return {"message": "Fiber Racce API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
