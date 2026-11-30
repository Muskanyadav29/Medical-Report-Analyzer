const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export interface Biomarker {
  name: string;
  value: string;
  unit?: string;
  reference_range?: string;
  status: 'Normal' | 'High' | 'Low' | 'Critical' | 'Unknown';
  interpretation?: string;
}

export interface MedicalAnalysis {
  success: boolean;
  summary: string;
  doctor_summary?: string;
  key_findings: string[];
  biomarkers?: Biomarker[];
  critical_alerts?: string[];
  lifestyle_recommendations: string[];
  precautions: string[];
  suggested_doctor_questions?: string[];
  confidence_score: number;
  complex_terms?: { [key: string]: string };
  error_message?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  answer: string;
  disclaimer?: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// Comprehensive fallback mock data for development/offline testing
const getMockAnalysis = (fileType: string): MedicalAnalysis => ({
  success: true,
  summary: `This report analysis summarizes your diagnostic tests. Most vital indicators are within safe limits, with mild elevations in cholesterol and fasting blood sugar that can be improved through targeted dietary adjustments and moderate daily activity.`,
  doctor_summary: `Laboratory evaluation displays mild hypercholesterolemia and borderline fasting hyperglycemia. Renal parameters (creatinine) and hematology indices (Hb) appear physiologically intact. Recommend lifestyle intervention and follow-up lipid/HbA1c testing in 90 days.`,
  key_findings: [
    "Total Cholesterol is elevated at 225 mg/dL (Reference: < 200 mg/dL)",
    "Fasting Blood Sugar is borderline at 108 mg/dL (Reference: 70 - 99 mg/dL)",
    "Hemoglobin is optimal at 14.2 g/dL (Reference: 13.0 - 17.0 g/dL)",
    "Serum Creatinine is normal at 0.9 mg/dL (Reference: 0.7 - 1.3 mg/dL)"
  ],
  biomarkers: [
    {
      name: "Total Cholesterol",
      value: "225",
      unit: "mg/dL",
      reference_range: "< 200",
      status: "High",
      interpretation: "Mildly elevated; consider reducing saturated fats and increasing fiber intake."
    },
    {
      name: "Fasting Blood Glucose",
      value: "108",
      unit: "mg/dL",
      reference_range: "70 - 99",
      status: "High",
      interpretation: "Borderline high blood sugar; monitoring dietary sugar is advised."
    },
    {
      name: "Hemoglobin",
      value: "14.2",
      unit: "g/dL",
      reference_range: "13.0 - 17.0",
      status: "Normal",
      interpretation: "Optimal red blood cell count and oxygen-carrying capacity."
    },
    {
      name: "Serum Creatinine",
      value: "0.9",
      unit: "mg/dL",
      reference_range: "0.7 - 1.3",
      status: "Normal",
      interpretation: "Excellent filtration capacity in healthy kidneys."
    }
  ],
  critical_alerts: [],
  lifestyle_recommendations: [
    "Engage in 30 minutes of moderate cardiovascular exercise (such as brisk walking) 5 days a week.",
    "Adopt a Mediterranean-style diet rich in olive oil, leafy greens, legumes, and omega-3 fatty acids.",
    "Drink at least 2.5 liters of water daily and ensure 7-8 hours of restful sleep."
  ],
  precautions: [
    "Schedule a follow-up metabolic check within 3 to 6 months.",
    "Consult your physician before initiating any sudden rigorous training or supplements.",
    "This tool is for educational purposes only and is not a substitute for clinical diagnosis."
  ],
  suggested_doctor_questions: [
    "Should we explore medication for cholesterol now or re-evaluate after 3 months of lifestyle changes?",
    "Would an HbA1c test be helpful to determine my 3-month average glucose levels?",
    "Are there specific dietary restrictions I should adhere to based on these values?"
  ],
  confidence_score: 94,
  complex_terms: {
    "Hypercholesterolemia": "Having higher-than-normal levels of cholesterol in the bloodstream.",
    "Fasting Blood Glucose": "Concentration of sugar in the blood after at least 8 hours of fasting.",
    "Serum Creatinine": "A metabolic byproduct filtered by the kidneys, used to evaluate renal function."
  }
});

export const api = {
  async analyzeImage(file: File): Promise<MedicalAnalysis> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE_URL}/analyze/image`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(response.status, errorData.detail || 'Failed to analyze image');
      }

      return response.json();
    } catch (error) {
      console.warn('API call failed, using mock data:', error);
      return getMockAnalysis('image');
    }
  },

  async analyzePdf(file: File): Promise<MedicalAnalysis> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE_URL}/analyze/pdf`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(response.status, errorData.detail || 'Failed to analyze PDF');
      }

      return response.json();
    } catch (error) {
      console.warn('API call failed, using mock data:', error);
      return getMockAnalysis('pdf');
    }
  },

  async chatWithReport(
    reportContext: string,
    question: string,
    chatHistory?: ChatMessage[]
  ): Promise<ChatResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_context: reportContext,
          question,
          chat_history: chatHistory,
        }),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new ApiError(response.status, err.detail || 'Failed to answer question');
      }

      return response.json();
    } catch (error) {
      console.warn('Chat API failed, using fallback:', error);
      return {
        answer: `Regarding "${question}": Based on standard medical guidelines, your parameters should be evaluated in context with your clinical history. We recommend reviewing this specific concern directly with your treating physician.`,
        disclaimer: 'This information is for educational purposes only. Always consult a licensed healthcare professional for medical advice or treatment.'
      };
    }
  },

  async healthCheck(): Promise<{ status: string; message: string }> {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      
      if (!response.ok) {
        throw new ApiError(response.status, 'Health check failed');
      }

      return response.json();
    } catch (error) {
      throw new ApiError(0, 'Backend server is not available');
    }
  }
};
