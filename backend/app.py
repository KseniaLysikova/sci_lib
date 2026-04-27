from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.fluent_logging import setup_fluent_logging
from backend.middleware.metrics_middleware import MetricsMiddleware
from backend.routers.access_requests import router as access_router
from backend.routers.articles import router as articles_router
from backend.routers.auth import router as auth_router
from backend.routers.favorites import router as favorites_router
from backend.routers.metrics import router as metrics_router
from backend.routers.uploads import router as uploads_router
from backend.services.startup import startup_event

setup_fluent_logging("backend")

app = FastAPI(
    title="Scientific Library API",
    description="Backend API for academic library with AI article processing",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(MetricsMiddleware)


@app.on_event("startup")
def on_startup():
    startup_event()


@app.get("/")
async def root():
    return {"message": "Scientific Library API is running"}


@app.get("/health")
async def healthcheck():
    return {"status": "ok"}


app.include_router(auth_router, prefix="/api/auth", tags=["Auth"])
app.include_router(access_router, prefix="/api/access-requests", tags=["Access Requests"])
app.include_router(articles_router, prefix="/api/articles", tags=["Articles"])
app.include_router(favorites_router, prefix="/api/favorites", tags=["Favorites"])
app.include_router(uploads_router, prefix="/api/uploads", tags=["Uploads"])
app.include_router(metrics_router, prefix="/api/metrics", tags=["Metrics"])
