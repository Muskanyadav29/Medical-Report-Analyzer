const getBaseUrl = (): string => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    // When visiting on localhost/127.0.0.1, connect directly to the local FastAPI port
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:8000';
    }
  }
  // Otherwise use relative /api proxy (for Netlify and public tunnels)
  return import.meta.env.VITE_API_URL || '/api';
};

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

export const api = {
  async analyzeImage(file: File): Promise<MedicalAnalysis> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const baseUrl = getBaseUrl();
      const response = await fetch(`${baseUrl}/analyze/image`, {
        method: 'POST',
        headers: {
          'ngrok-skip-browser-warning': 'true',
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(response.status, errorData.detail || 'Failed to analyze image');
      }

      return response.json();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, (error as Error).message || 'Failed to analyze image');
    }
  },

  async analyzePdf(file: File): Promise<MedicalAnalysis> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const baseUrl = getBaseUrl();
      const response = await fetch(`${baseUrl}/analyze/pdf`, {
        method: 'POST',
        headers: {
          'ngrok-skip-browser-warning': 'true',
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(response.status, errorData.detail || 'Failed to analyze PDF');
      }

      return response.json();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, (error as Error).message || 'Failed to analyze PDF');
    }
  },

  async chatWithReport(
    reportContext: string,
    question: string,
    chatHistory?: ChatMessage[]
  ): Promise<ChatResponse> {
    try {
      const baseUrl = getBaseUrl();
      const response = await fetch(`${baseUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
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
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, (error as Error).message || 'Failed to answer question');
    }
  },

  async healthCheck(): Promise<{ status: string; message: string }> {
    try {
      const baseUrl = getBaseUrl();
      const response = await fetch(`${baseUrl}/health`, {
        headers: {
          'ngrok-skip-browser-warning': 'true',
        },
      });
      
      if (!response.ok) {
        throw new ApiError(response.status, 'Health check failed');
      }

      return response.json();
    } catch (error) {
      throw new ApiError(0, 'Backend server is not available');
    }
  }
};
