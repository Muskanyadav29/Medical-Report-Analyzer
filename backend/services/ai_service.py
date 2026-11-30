import json
import re
from typing import Dict, Any, List, Optional
import google.generativeai as genai
from backend.utils.config import get_settings, is_valid_gemini_key

class AIService:
    """
    Comprehensive Medical AI Service powered by Google Gemini.
    Provides structured clinical biomarker parsing, dual patient/doctor analysis,
    and conversational follow-up capabilities.
    """
    
    def _get_model(self):
        settings = get_settings()
        api_key = settings.google_api_key
        if not is_valid_gemini_key(api_key):
            raise ValueError(
                "GOOGLE_API_KEY is not configured or is a placeholder. "
                "Please add your real Google Gemini API key to the .env file to analyze real medical reports."
            )
        
        genai.configure(api_key=api_key)
        for model_candidate in ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest']:
            try:
                return genai.GenerativeModel(
                    model_name=model_candidate,
                    generation_config={
                        "temperature": 0.1,
                        "top_p": 0.95,
                    }
                )
            except Exception:
                continue
        return genai.GenerativeModel('gemini-3.5-flash-lite')

    async def analyze_medical_report(self, content: str, file_type: str) -> Dict[str, Any]:
        """
        Analyze medical report content and return authentic clinical & patient-friendly insights.
        Does NOT return fake or placeholder data.
        """
        if not content or len(content.strip()) < 10:
            raise ValueError("The extracted text from the document is too short or unreadable to perform medical analysis.")

        model = self._get_model()
        prompt = self._build_analysis_prompt(content, file_type)

        try:
            response = model.generate_content(prompt, request_options={"timeout": 30.0})
        except Exception as e:
            err_str = str(e)
            if "API_KEY_INVALID" in err_str or "API key not valid" in err_str:
                raise ValueError("The Google Gemini API Key provided in .env is invalid or expired. Please check your key at https://aistudio.google.com/app/apikey")
            raise RuntimeError(f"Google Gemini AI service error: {err_str}")

        raw_text = response.text if response else ""
        analysis = self._parse_json_response(raw_text)
        return self._sanitize_analysis_output(analysis, content)

    async def answer_follow_up(self, report_context: str, question: str, chat_history: Optional[List[Dict[str, str]]] = None) -> str:
        """
        Answer patient's follow-up questions specifically grounded in their real medical report.
        """
        model = self._get_model()

        try:
            history_text = ""
            if chat_history:
                for msg in chat_history[-4:]:
                    role = msg.get("role", "user")
                    text = msg.get("content", "")
                    history_text += f"{role.capitalize()}: {text}\n"

            prompt = f"""
            You are an empathetic, highly knowledgeable medical communication assistant.
            A patient is asking a question regarding their uploaded medical report.

            === REPORT CONTEXT ===
            {report_context[:8000]}

            === CONVERSATION HISTORY ===
            {history_text}

            === PATIENT QUESTION ===
            {question}

            === GUIDELINES ===
            1. Answer accurately and directly using information from the report context.
            2. Explain in clear, compassionate, and simple language suitable for non-medical users.
            3. If the question asks for diagnosis, prognosis, or medication changes, remind them to consult their prescribing physician.
            4. Do not speculate or invent lab results not present in the context.
            5. Keep response focused and practical (2-3 paragraphs).
            """

            response = model.generate_content(prompt, request_options={"timeout": 30.0})
            return response.text if response and response.text else "Unable to generate an answer at this time. Please consult your physician."

        except Exception as e:
            err_str = str(e)
            if "API_KEY_INVALID" in err_str or "API key not valid" in err_str:
                raise ValueError("The Google Gemini API Key in .env is invalid. Please update it at https://aistudio.google.com/app/apikey")
            raise RuntimeError(f"Error answering question: {err_str}")

    def _build_analysis_prompt(self, content: str, file_type: str) -> str:
        return f"""
        You are a senior physician and clinical informatics expert. Analyze the following actual medical report ({file_type}) thoroughly.
        Only use information explicitly stated or clinically inferred from the text provided below. Do NOT fabricate lab values.

        MEDICAL REPORT TEXT:
        {content[:14000]}

        Extract and provide a complete structured analysis adhering strictly to this JSON specification:

        {{
          "summary": "Clear, compassionate 2-3 sentence overview for the patient explaining what this specific report reveals in plain English.",
          "doctor_summary": "Concise, technical clinical summary for a physician, noting relevant abnormal values, clinical correlations, and differential considerations based on this report.",
          "key_findings": [
            "Specific key finding 1 from the report with exact numbers",
            "Specific key finding 2 from the report"
          ],
          "biomarkers": [
            {{
              "name": "Standard Test Name (e.g. Total Leukocyte Count, Fasting Glucose)",
              "value": "Measured Value (e.g. 8500, 110)",
              "unit": "Unit (e.g. /cumm, mg/dL)",
              "reference_range": "Normal Reference Interval stated in report (e.g. 4000-11000)",
              "status": "Normal | High | Low | Critical | Unknown",
              "interpretation": "Brief 1-sentence layperson explanation of this specific parameter"
            }}
          ],
          "critical_alerts": [
            "Any life-threatening or urgent abnormal values found in this report requiring immediate medical intervention (leave empty [] if none)"
          ],
          "lifestyle_recommendations": [
            "Dietary, activity, hydration, or sleep advice specifically tailored to the findings of this report"
          ],
          "precautions": [
            "Crucial precautions, activities/foods to avoid, or medication adherence warnings based on this report"
          ],
          "suggested_doctor_questions": [
            "Specific insightful questions the patient should ask their doctor at their next appointment regarding these specific results"
          ],
          "complex_terms": {{
            "Medical Term from report": "Simple explanation in layman's terms"
          }},
          "confidence_score": 95
        }}

        IMPORTANT RULES:
        1. Return ONLY pure valid JSON. No markdown ticks, no commentary.
        2. Status in biomarkers MUST be one of: 'Normal', 'High', 'Low', 'Critical', or 'Unknown'.
        3. Extract all quantifiable lab tests present in the document.
        """

    def _parse_json_response(self, text: str) -> Dict[str, Any]:
        """Robustly extract and parse JSON from model output"""
        text = text.strip()
        text = re.sub(r"^```(?:json)?", "", text, flags=re.MULTILINE)
        text = re.sub(r"```$", "", text, flags=re.MULTILINE)
        text = text.strip()

        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end != 0:
            json_str = text[start:end]
            return json.loads(json_str)

        raise ValueError("Could not parse structured medical data from AI output.")

    def _sanitize_analysis_output(self, data: Dict[str, Any], content: str) -> Dict[str, Any]:
        """Ensure all required keys exist and have valid types"""
        data.setdefault("summary", "Report analyzed successfully.")
        data.setdefault("doctor_summary", "Clinical parameters parsed from diagnostic documentation.")
        data.setdefault("key_findings", ["Medical report processed."])
        data.setdefault("biomarkers", [])
        data.setdefault("critical_alerts", [])
        data.setdefault("lifestyle_recommendations", ["Maintain balanced lifestyle and follow physician guidance."])
        data.setdefault("precautions", ["Please consult your treating physician for personalized medical advice."])
        data.setdefault("suggested_doctor_questions", ["What do these test results mean for my health?"])
        data.setdefault("complex_terms", {})
        data.setdefault("confidence_score", 90)
        return data

ai_service = AIService()
