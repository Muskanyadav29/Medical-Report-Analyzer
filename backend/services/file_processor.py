import io
from PIL import Image
import PyPDF2
from fastapi import UploadFile
import google.generativeai as genai
from typing import Optional, List
from backend.utils.config import get_settings, is_valid_gemini_key

class FileProcessor:
    """Service for processing medical report files (images and PDFs)"""

    def _get_vision_model(self):
        settings = get_settings()
        api_key = settings.google_api_key
        if not is_valid_gemini_key(api_key):
            raise ValueError(
                "GOOGLE_API_KEY is not configured or is invalid. "
                "Please add a valid Google Gemini API key to the .env file to extract text from report images."
            )
        genai.configure(api_key=api_key)
        for model_candidate in ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest']:
            try:
                return genai.GenerativeModel(model_candidate)
            except Exception:
                continue
        return genai.GenerativeModel('gemini-3.5-flash-lite')

    async def process_image(self, file: UploadFile) -> str:
        """
        Process an image file and extract text content using Gemini Vision
        """
        try:
            image_data = await file.read()
            if not image_data:
                raise ValueError("Uploaded image file is empty.")

            # Validate image with Pillow
            try:
                image = Image.open(io.BytesIO(image_data))
                image.verify()
                image = Image.open(io.BytesIO(image_data))
            except Exception as img_err:
                raise ValueError(f"Invalid image format: {str(img_err)}")

            # Extract text with Gemini Vision
            text_content = await self._extract_text_from_image(image, image_data, file.content_type or "image/png")
            return text_content
            
        except Exception as e:
            raise Exception(f"Image processing failed: {str(e)}")
    
    async def process_pdf(self, file: UploadFile) -> str:
        """
        Process a PDF file and extract text content.
        Uses digital text extraction first; falls back to embedded image OCR for scanned reports.
        """
        try:
            pdf_data = await file.read()
            if not pdf_data:
                raise ValueError("Uploaded PDF file is empty.")

            # Step 1: Digital text extraction via PyPDF2
            text_content = self._extract_text_from_pdf(pdf_data)

            # Step 2: Fallback for scanned/image-based PDFs if selectable text is sparse
            if len(text_content.strip()) < 50:
                scanned_text = await self._extract_from_scanned_pdf(pdf_data)
                if scanned_text.strip():
                    text_content = scanned_text

            if not text_content.strip():
                raise ValueError("Could not extract any readable medical text from this PDF.")

            return text_content
            
        except Exception as e:
            raise Exception(f"PDF processing failed: {str(e)}")

    async def _extract_text_from_image(self, image: Image.Image, image_data: bytes, mime_type: str = "image/png") -> str:
        """
        Extract text from image using Gemini Vision
        """
        model = self._get_vision_model()

        try:
            prompt = """
            You are a medical OCR specialist. Extract all visible text, laboratory parameters, 
            test names, observed values, reference ranges, patient age/gender, and physician conclusions from this medical report.
            Preserve exact numbers, units, and clinical flags (High/Low/Positive/Negative).
            Format the output with clean markdown headings and tables.
            """
            
            clean_mime = mime_type if mime_type in ["image/jpeg", "image/png", "image/webp"] else "image/png"
            response = model.generate_content([prompt, {"mime_type": clean_mime, "data": image_data}], request_options={"timeout": 30.0})
            return response.text if response and response.text else "No text could be extracted from the image."
            
        except Exception as e:
            err_str = str(e)
            if "API_KEY_INVALID" in err_str or "API key not valid" in err_str:
                raise ValueError("Invalid Google Gemini API key. Please check your GOOGLE_API_KEY in .env.")
            raise RuntimeError(f"OCR Vision extraction failed: {err_str}")

    def _extract_text_from_pdf(self, pdf_data: bytes) -> str:
        """
        Extract text from PDF using PyPDF2
        """
        try:
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(pdf_data))
            text_content = ""
            for page_num in range(len(pdf_reader.pages)):
                page = pdf_reader.pages[page_num]
                page_text = page.extract_text() or ""
                if page_text:
                    text_content += f"\n--- Page {page_num + 1} ---\n" + page_text
            
            return self._clean_extracted_text(text_content)
        except Exception as e:
            print(f"PyPDF2 extraction error: {e}")
            return ""

    async def _extract_from_scanned_pdf(self, pdf_data: bytes) -> str:
        """
        Extract images from scanned PDF pages and process via Gemini Vision
        """
        try:
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(pdf_data))
            extracted_pages_text = []

            for page_index, page in enumerate(pdf_reader.pages):
                if hasattr(page, 'images') and page.images:
                    for img_index, img_file in enumerate(page.images):
                        try:
                            img_bytes = img_file.data
                            pil_img = Image.open(io.BytesIO(img_bytes))
                            page_text = await self._extract_text_from_image(pil_img, img_bytes, "image/png")
                            extracted_pages_text.append(f"\n--- Scanned Page {page_index + 1} Image {img_index + 1} ---\n{page_text}")
                        except Exception as img_err:
                            print(f"Error reading embedded image: {img_err}")

            return "\n".join(extracted_pages_text)
        except Exception as e:
            print(f"Scanned PDF extraction failed: {e}")
            return ""

    def _clean_extracted_text(self, text: str) -> str:
        """Clean and normalize extracted text"""
        text = text.replace('\x00', '')
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        cleaned = "\n".join(lines)
        if len(cleaned) > 15000:
            cleaned = cleaned[:15000] + "\n... [Content truncated for processing]"
        return cleaned
