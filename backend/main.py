from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
from dotenv import load_dotenv
import os
import traceback

from backend.models import AnalysisRequest, AnalysisResponse, ChatRequest, ChatResponse, HealthResponse
from backend.services.ai_service import AIService
from backend.services.file_processor import FileProcessor
from backend.utils.config import get_settings

# Load environment variables
load_dotenv()

# Initialize FastAPI app
app = FastAPI(
    title="Medical Report Analyzer API",
    description="AI-powered medical report analysis using Gemini 2.0 with structured biomarker extraction and clinical insights",
    version="2.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
settings = get_settings()
ai_service = AIService()
file_processor = FileProcessor()

@app.get("/health", response_model=HealthResponse)
@app.get("/api/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    return HealthResponse(
        status="healthy",
        message="Medical Report Analyzer API v2.0 is operational."
    )

@app.post("/analyze/image", response_model=AnalysisResponse)
@app.post("/api/analyze/image", response_model=AnalysisResponse)
async def analyze_image(file: UploadFile = File(...)):
    """
    Analyze a medical report image, extract text & biomarkers, and generate comprehensive insights.
    """
    try:
        # Validate file type
        if file.content_type is None:
            if not file.filename or not any(file.filename.lower().endswith(ext) for ext in ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp']):
                raise HTTPException(status_code=400, detail="File must be an image (JPG, PNG, GIF, BMP, WEBP)")
        elif not file.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")
        
        # Process the image
        image_data = await file_processor.process_image(file)
        
        # Analyze with AI
        analysis = await ai_service.analyze_medical_report(image_data, "image")
        analysis["success"] = True
        
        return AnalysisResponse(**analysis)
    
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        print(f"Error in analyze_image: {str(e)}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze/pdf", response_model=AnalysisResponse)
@app.post("/api/analyze/pdf", response_model=AnalysisResponse)
async def analyze_pdf(file: UploadFile = File(...)):
    """
    Analyze a PDF medical report (digital or scanned) and provide structured clinical insights.
    """
    try:
        # Validate file type
        if file.content_type is None:
            if not file.filename or not file.filename.lower().endswith('.pdf'):
                raise HTTPException(status_code=400, detail="File must be a PDF")
        elif file.content_type != 'application/pdf':
            raise HTTPException(status_code=400, detail="File must be a PDF")
        
        # Process the PDF
        pdf_data = await file_processor.process_pdf(file)
        
        # Analyze with AI
        analysis = await ai_service.analyze_medical_report(pdf_data, "pdf")
        analysis["success"] = True
        
        return AnalysisResponse(**analysis)
    
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        print(f"Error in analyze_pdf: {str(e)}")
        print(f"Traceback: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat", response_model=ChatResponse)
@app.post("/api/chat", response_model=ChatResponse)
async def chat_with_report(req: ChatRequest):
    """
    Ask interactive follow-up questions grounded specifically in the analyzed medical report.
    """
    try:
        if not req.question.strip():
            raise HTTPException(status_code=400, detail="Question cannot be empty.")
        
        answer = await ai_service.answer_follow_up(
            report_context=req.report_context,
            question=req.question,
            chat_history=req.chat_history
        )
        return ChatResponse(answer=answer)
    except HTTPException:
        raise
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        print(f"Error in chat_with_report: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Medical Report Analyzer API v2.0",
        "status": "online",
        "endpoints": {
            "health": "/health",
            "analyze_image": "/analyze/image",
            "analyze_pdf": "/analyze/pdf",
            "chat": "/chat"
        }
    }

if __name__ == "__main__":
    uvicorn.run(
        "backend.main:app",
        host=settings.backend_host,
        port=settings.backend_port,
        reload=True
    )
