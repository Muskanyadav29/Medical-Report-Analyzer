from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Literal

class Biomarker(BaseModel):
    """Structured clinical biomarker / lab test parameter"""
    name: str = Field(..., description="Name of the test or biomarker (e.g., Fasting Blood Glucose, HbA1c)")
    value: str = Field(..., description="Measured value from the report (e.g., 140, 7.2)")
    unit: Optional[str] = Field(None, description="Measurement unit (e.g., mg/dL, %, g/dL)")
    reference_range: Optional[str] = Field(None, description="Normal reference interval (e.g., 70-99)")
    status: Literal["Normal", "High", "Low", "Critical", "Unknown"] = Field("Normal", description="Clinical interpretation")
    interpretation: Optional[str] = Field(None, description="Short layperson explanation of what this specific value means")

class AnalysisRequest(BaseModel):
    """Request model for medical report analysis"""
    file_type: str
    content: str

class AnalysisResponse(BaseModel):
    """Enhanced response model for medical report analysis"""
    success: bool
    summary: str
    doctor_summary: Optional[str] = None
    key_findings: List[str]
    biomarkers: List[Biomarker] = []
    critical_alerts: List[str] = []
    lifestyle_recommendations: List[str]
    precautions: List[str]
    suggested_doctor_questions: List[str] = []
    confidence_score: float
    complex_terms: Optional[Dict[str, str]] = None
    error_message: Optional[str] = None

class ChatRequest(BaseModel):
    """Request model for asking follow-up questions about the analyzed report"""
    report_context: str
    question: str
    chat_history: Optional[List[Dict[str, str]]] = None

class ChatResponse(BaseModel):
    """Response model for report follow-up questions"""
    answer: str
    disclaimer: str = "This information is for educational purposes only. Always consult a licensed healthcare professional for medical advice or treatment."

class HealthResponse(BaseModel):
    """Health check response model"""
    status: str
    message: str
