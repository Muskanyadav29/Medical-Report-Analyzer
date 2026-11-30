import { useState } from "react";
import {
  FileText,
  TrendingUp,
  Heart,
  Shield,
  Gauge,
  HelpCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Stethoscope,
  User,
  Volume2,
  VolumeX,
  Printer,
  Send,
  MessageSquare,
  Copy,
  Check,
  Activity
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { MedicalAnalysis, api, ChatMessage } from "@/lib/api";
import { toast } from "sonner";

interface AnalysisResultsProps {
  analysis: MedicalAnalysis;
  onReset: () => void;
}

export const AnalysisResults = ({
  analysis,
  onReset,
}: AnalysisResultsProps) => {
  const [expandedTerms, setExpandedTerms] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<"patient" | "doctor">("patient");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);

  const toggleTerm = (term: string) => {
    setExpandedTerms((prev) =>
      prev.includes(term) ? prev.filter((t) => t !== term) : [...prev, term]
    );
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return "text-emerald-700 bg-emerald-100 border-emerald-300";
    if (confidence >= 60) return "text-amber-700 bg-amber-100 border-amber-300";
    return "text-rose-700 bg-rose-100 border-rose-300";
  };

  const getStatusBadge = (status: string) => {
    switch (status.toLowerCase()) {
      case "normal":
        return <Badge className="bg-emerald-500 text-white hover:bg-emerald-600">Normal</Badge>;
      case "high":
        return <Badge className="bg-amber-500 text-white hover:bg-amber-600">High</Badge>;
      case "low":
        return <Badge className="bg-sky-500 text-white hover:bg-sky-600">Low</Badge>;
      case "critical":
        return <Badge className="bg-rose-600 text-white animate-pulse">Critical</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Text to Speech
  const toggleSpeech = () => {
    if (!('speechSynthesis' in window)) {
      toast.error("Text-to-speech is not supported in this browser.");
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const textToSpeak = viewMode === "patient" ? analysis.summary : (analysis.doctor_summary || analysis.summary);
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  // Copy Suggested Questions
  const copyQuestions = () => {
    if (!analysis.suggested_doctor_questions?.length) return;
    const text = analysis.suggested_doctor_questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
    navigator.clipboard.writeText(text);
    setCopiedQuestions(true);
    toast.success("Doctor questions copied to clipboard!");
    setTimeout(() => setCopiedQuestions(false), 2500);
  };

  // Handle Asking Follow-up Questions
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || isAsking) return;

    const userText = chatInput.trim();
    setChatInput("");
    const newHistory: ChatMessage[] = [...chatMessages, { role: "user", content: userText }];
    setChatMessages(newHistory);
    setIsAsking(true);

    try {
      const reportContext = `
Summary: ${analysis.summary}
Key Findings: ${analysis.key_findings.join("; ")}
Biomarkers: ${JSON.stringify(analysis.biomarkers || [])}
Recommendations: ${analysis.lifestyle_recommendations.join("; ")}
Precautions: ${analysis.precautions.join("; ")}
      `;

      const response = await api.chatWithReport(reportContext, userText, newHistory);
      setChatMessages([...newHistory, { role: "assistant", content: response.answer }]);
    } catch (err) {
      toast.error("Failed to receive answer. Please try again.");
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Activity className="w-6 h-6 text-blue-600" />
            Diagnostic Analysis Results
          </h2>
          <p className="text-sm text-slate-500">
            AI-assisted clinical evaluation and patient education summary
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dual Audience Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
            <button
              onClick={() => setViewMode("patient")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                viewMode === "patient"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Patient View
            </button>
            <button
              onClick={() => setViewMode("doctor")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                viewMode === "doctor"
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              Clinical / Doctor View
            </button>
          </div>

          {/* Text to Speech */}
          <Button
            onClick={toggleSpeech}
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5 text-xs"
            title="Read summary aloud"
          >
            {isSpeaking ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4 text-blue-600" />}
            {isSpeaking ? "Stop" : "Listen"}
          </Button>

          {/* Print Button */}
          <Button
            onClick={() => window.print()}
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5 text-xs"
          >
            <Printer className="w-4 h-4" />
            Print
          </Button>

          {/* Reset Button */}
          <Button
            onClick={onReset}
            variant="default"
            size="sm"
            className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-700"
          >
            <RefreshCw className="w-4 h-4" />
            New Report
          </Button>
        </div>
      </div>

      {/* Critical Alerts Banner (if present) */}
      {analysis.critical_alerts && analysis.critical_alerts.length > 0 && (
        <div className="bg-rose-50 border-2 border-rose-400 rounded-xl p-4 flex items-start gap-4 animate-bounce">
          <AlertTriangle className="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-bold text-rose-900">Urgent Clinical Alert</h4>
            <p className="text-sm text-rose-800">
              The following values or findings require immediate clinical review by a physician:
            </p>
            <ul className="list-disc list-inside text-sm text-rose-900 font-medium">
              {analysis.critical_alerts.map((alert, i) => (
                <li key={i}>{alert}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Confidence Score Bar */}
      <Card className="bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-purple-50/70 border-blue-200">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-700">
            <Gauge className="w-4 h-4 text-blue-600" />
            AI Document Confidence & Readability Index
          </CardTitle>
          <Badge className={getConfidenceColor(analysis.confidence_score)}>
            {analysis.confidence_score >= 80 ? "High Quality Scan" : "Acceptable Clarity"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Progress value={analysis.confidence_score} className="flex-1 h-2" />
            <span className="text-lg font-bold text-slate-800">
              {analysis.confidence_score}%
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Summary Section (Dynamic based on View Mode) */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-3 border-b bg-slate-50/50">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <FileText className="w-5 h-5 text-blue-600" />
              {viewMode === "patient" ? "Patient-Friendly Overview" : "Clinical & Physician Impression"}
            </CardTitle>
            <Badge variant="outline" className="text-xs">
              {viewMode === "patient" ? "Layperson Mode" : "Medical Terms Active"}
            </Badge>
          </div>
          <CardDescription>
            {viewMode === "patient"
              ? "A simplified explanation designed to be clear and accessible without confusing jargon."
              : "Technical review covering clinical indications, differentials, and standard biomarker ranges."}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <p className="text-slate-700 leading-relaxed text-base font-normal">
            {viewMode === "patient"
              ? analysis.summary
              : (analysis.doctor_summary || analysis.summary)}
          </p>
        </CardContent>
      </Card>

      {/* Structured Biomarkers Table */}
      {analysis.biomarkers && analysis.biomarkers.length > 0 && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3 border-b bg-slate-50/50">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <Activity className="w-5 h-5 text-emerald-600" />
              Structured Biomarker & Lab Values
            </CardTitle>
            <CardDescription>
              Detailed breakdown of quantifiable tests, standard reference ranges, and clinical flags.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 p-0 sm:p-6 overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b bg-slate-100/60 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Test Parameter</th>
                  <th className="py-3 px-4 font-semibold">Measured Value</th>
                  <th className="py-3 px-4 font-semibold">Reference Range</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Clinical Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysis.biomarkers.map((marker, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900">{marker.name}</td>
                    <td className="py-3 px-4 text-slate-800 font-semibold">
                      {marker.value} {marker.unit && <span className="text-xs font-normal text-slate-500">{marker.unit}</span>}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {marker.reference_range ? `${marker.reference_range} ${marker.unit || ''}` : "N/A"}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(marker.status)}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">{marker.interpretation || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Key Findings */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="pb-3 border-b bg-slate-50/50">
          <CardTitle className="flex items-center gap-2 text-slate-800">
            <TrendingUp className="w-5 h-5 text-green-600" />
            Key Clinical Findings
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid sm:grid-cols-2 gap-3">
            {analysis.key_findings.map((finding, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-100 hover:border-slate-200 transition-all"
              >
                <div className="w-2.5 h-2.5 bg-blue-600 rounded-full mt-1.5 flex-shrink-0"></div>
                <p className="text-sm text-slate-700 font-medium leading-relaxed">{finding}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Lifestyle Recommendations & Precautions */}
      <div className="grid lg:grid-cols-2 gap-8">
        {/* Lifestyle Recommendations */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3 border-b bg-slate-50/50">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <Heart className="w-5 h-5 text-rose-500" />
              Lifestyle & Dietary Guidance
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {analysis.lifestyle_recommendations.map((rec, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3 bg-emerald-50/60 rounded-lg border-l-4 border-emerald-500"
                >
                  <p className="text-sm text-slate-700 leading-relaxed">{rec}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Precautions */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3 border-b bg-slate-50/50">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <Shield className="w-5 h-5 text-amber-500" />
              Precautions & Follow-Up Notes
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {analysis.precautions.map((prec, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3 bg-amber-50/60 rounded-lg border-l-4 border-amber-500"
                >
                  <p className="text-sm text-slate-700 leading-relaxed">{prec}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Suggested Questions for Your Doctor */}
      {analysis.suggested_doctor_questions && analysis.suggested_doctor_questions.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/30 shadow-sm">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-indigo-900">
                <Stethoscope className="w-5 h-5 text-indigo-600" />
                Suggested Questions for Your Physician
              </CardTitle>
              <CardDescription>
                Print or bring these questions to your next appointment to discuss your results effectively.
              </CardDescription>
            </div>
            <Button
              onClick={copyQuestions}
              variant="outline"
              size="sm"
              className="flex items-center gap-1.5 text-xs border-indigo-300 text-indigo-700 hover:bg-indigo-100"
            >
              {copiedQuestions ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedQuestions ? "Copied" : "Copy Questions"}
            </Button>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="space-y-2">
              {analysis.suggested_doctor_questions.map((question, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-indigo-100 shadow-2xs">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex-shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <p className="text-sm font-medium text-slate-800">{question}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Complex Terms Glossary */}
      {analysis.complex_terms && Object.keys(analysis.complex_terms).length > 0 && (
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3 border-b bg-slate-50/50">
            <CardTitle className="flex items-center gap-2 text-slate-800">
              <HelpCircle className="w-5 h-5 text-purple-600" />
              Medical Terms Explained in Layman's Language
            </CardTitle>
            <CardDescription>Click any term below to view its simple, clear definition.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid sm:grid-cols-2 gap-3">
              {Object.entries(analysis.complex_terms).map(([term, explanation]) => (
                <div key={term} className="border border-purple-100 rounded-lg overflow-hidden bg-white shadow-2xs">
                  <button
                    onClick={() => toggleTerm(term)}
                    className="w-full flex items-center justify-between p-3.5 bg-purple-50/50 hover:bg-purple-100/60 transition-colors text-left"
                  >
                    <span className="font-semibold text-purple-900 text-sm">{term}</span>
                    {expandedTerms.includes(term) ? (
                      <ChevronUp className="w-4 h-4 text-purple-600" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-purple-600" />
                    )}
                  </button>
                  {expandedTerms.includes(term) && (
                    <div className="p-3.5 bg-white border-t border-purple-100">
                      <p className="text-xs text-slate-700 leading-relaxed">{explanation}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Interactive Report Chat Assistant */}
      <Card className="border-blue-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="pb-3 border-b bg-blue-50/50">
          <CardTitle className="flex items-center gap-2 text-blue-950">
            <MessageSquare className="w-5 h-5 text-blue-600" />
            Have Questions About This Report? Ask the AI Assistant
          </CardTitle>
          <CardDescription>
            Ask specific follow-up questions (e.g., "What foods should I avoid with this report?", "Can I continue cardio workouts?").
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4">
          {/* Chat Messages Log */}
          {chatMessages.length > 0 && (
            <div className="space-y-3 max-h-80 overflow-y-auto p-3 bg-slate-50 rounded-xl border border-slate-100">
              {chatMessages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white rounded-br-none"
                        : "bg-white text-slate-800 border border-slate-200 shadow-2xs rounded-bl-none"
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>
                  </div>
                </div>
              ))}
              {isAsking && (
                <div className="flex gap-2 items-center text-xs text-slate-500 py-1">
                  <div className="w-2 h-2 bg-blue-600 rounded-full animate-ping"></div>
                  Reviewing report data and consulting guidelines...
                </div>
              )}
            </div>
          )}

          {/* Chat Input Bar */}
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything about this report (e.g. 'Can I drink coffee with these results?')..."
              className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
            />
            <Button
              type="submit"
              disabled={!chatInput.trim() || isAsking}
              className="bg-blue-600 hover:bg-blue-700 text-white px-5 rounded-xl flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Ask</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Safety & Legal Disclaimer */}
      <Card className="bg-amber-50/60 border-amber-200 shadow-2xs">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Clinical Disclaimer:</strong> This software is an informational aid designed to improve health literacy and patient communication. It is not an FDA/CE-cleared medical diagnostic device and does not substitute for qualified clinical consultation, diagnosis, or prescription. In an emergency or severe symptom onset, please contact emergency services or your nearest hospital immediately.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
