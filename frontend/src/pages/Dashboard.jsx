import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import api from '../api/axios';
import huggingfaceService from '../services/huggingfaceService';
import { Send, TrendingUp, Upload, FileText } from 'lucide-react';
import Button from '../components/ui/Button';
import Textarea from '../components/ui/Textarea';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';

const Dashboard = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [text, setText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [recentFeedback, setRecentFeedback] = useState([]);
  const [bulkText, setBulkText] = useState('');
  const [bulkAnalyzing, setBulkAnalyzing] = useState(false);
  const [bulkResults, setBulkResults] = useState([]);
  const [showBulk, setShowBulk] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [useSummary, setUseSummary] = useState(false);

  useEffect(() => {
    fetchRecentFeedback();
  }, []);

  const fetchRecentFeedback = async () => {
    try {
      const response = await api.get('/api/feedback/my-feedback?limit=5');
      setRecentFeedback(response.data.feedback);
    } catch (error) {
      console.error('Error fetching feedback:', error);
    }
  };

  const handleSummarize = async () => {
    if (!text.trim()) {
      addToast('Please enter text to summarize', 'error');
      return;
    }

    setSummarizing(true);
    setSummary(null);
    setUseSummary(false);

    try {
      const summaryResult = await huggingfaceService.summarizeText(text);
      setSummary(summaryResult);
      addToast('Text summarized successfully!', 'success');
    } catch (error) {
      console.error('Error summarizing text:', error);
      console.error('Full error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      
      if (error.message === 'HUGGINGFACE_PERMISSION_ERROR') {
        addToast('Hugging Face API permission denied. Using basic summarization.', 'warning');
        // Fallback to basic summarization
        const basicSummary = text.length > 100 ? text.substring(0, 97) + '...' : text;
        setSummary({
          summary: basicSummary,
          original_length: text.length,
          summary_length: basicSummary.length
        });
      } else {
        addToast(`Error summarizing text: ${error.message}`, 'error');
      }
    }

    setSummarizing(false);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setAnalyzing(true);
    setResult(null);

    try {
      // Use summary if available and user chose to use it
      const textToAnalyze = useSummary && summary ? summary.summary : text;
      
      let analysisResult;
      try {
        // Try Hugging Face service for sentiment analysis
        analysisResult = await huggingfaceService.analyzeSentiment(textToAnalyze);
      } catch (error) {
        if (error.message === 'HUGGINGFACE_PERMISSION_ERROR') {
          // Fall back to backend Flask API
          addToast('Hugging Face API permission denied. Using fallback analysis.', 'warning');
          const response = await api.post('/api/feedback/analyze', { 
            text: text,
            analyzedText: textToAnalyze
          });
          setResult(response.data);
          addToast('Feedback analyzed successfully!', 'success');
          fetchRecentFeedback();
          setText('');
          setSummary(null);
          setUseSummary(false);
          setAnalyzing(false);
          return;
        } else {
          throw error;
        }
      }
      
      // Save to backend with original text but analyzed text
      const response = await api.post('/api/feedback/analyze', { 
        text: text,
        analyzedText: textToAnalyze,
        sentiment: analysisResult.sentiment,
        confidence: analysisResult.confidence 
      });
      
      setResult(response.data);
      addToast('Feedback analyzed successfully!', 'success');
      fetchRecentFeedback();
      setText('');
      setSummary(null);
      setUseSummary(false);
    } catch (error) {
      console.error('Error analyzing feedback:', error);
      addToast('Error analyzing feedback. Please try again.', 'error');
    }

    setAnalyzing(false);
  };

  const handleBulkAnalyze = async (e) => {
    e.preventDefault();
    setBulkAnalyzing(true);
    setBulkResults([]);

    try {
      const texts = bulkText.split('\n').filter(text => text.trim().length > 0);
      
      if (texts.length === 0) {
        addToast('Please enter at least one feedback text', 'error');
        setBulkAnalyzing(false);
        return;
      }

      // Use Hugging Face service for bulk sentiment analysis
      const analysisResults = await huggingfaceService.bulkAnalyzeSentiments(texts);
      
      // Save all results to backend
      const response = await api.post('/api/feedback/analyze/bulk', { 
        results: analysisResults.results 
      });
      
      setBulkResults(response.data);
      addToast(`${texts.length} feedback items analyzed successfully!`, 'success');
      fetchRecentFeedback();
      setBulkText('');
    } catch (error) {
      console.error('Error analyzing bulk feedback:', error);
      addToast('Error analyzing bulk feedback. Please try again.', 'error');
    }

    setBulkAnalyzing(false);
  };

  const getSentimentVariant = (sentiment) => {
    switch (sentiment) {
      case 'positive': return 'success';
      case 'negative': return 'danger';
      case 'neutral': return 'neutral';
      default: return 'neutral';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
        <Button
          onClick={() => setShowBulk(!showBulk)}
          variant={showBulk ? "secondary" : "primary"}
          className="flex items-center space-x-2"
        >
          <Upload className="w-4 h-4" />
          <span>{showBulk ? "Single Analysis" : "Bulk Analysis"}</span>
        </Button>
      </div>

      {!showBulk ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Send className="w-5 h-5 mr-2 text-indigo-600" />
                Analyze Feedback
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAnalyze} className="space-y-4">
                <Textarea
                  label="Enter customer feedback"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type or paste customer feedback here..."
                  required
                  className="h-32"
                />
                
                {/* Summarizer Section */}
                <div className="flex flex-col space-y-2">
                  <Button
                    type="button"
                    onClick={handleSummarize}
                    variant="secondary"
                    disabled={summarizing || !text.trim()}
                    className="w-full"
                  >
                    {summarizing ? (
                      <>
                        <Spinner size="sm" className="mr-2" />
                        Summarizing...
                      </>
                    ) : (
                      <>
                        <FileText className="w-4 h-4 mr-2" />
                        Summarize Text
                      </>
                    )}
                  </Button>
                </div>

                {/* Summary Display */}
                {summary && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-semibold text-blue-800">Text Summary</h4>
                      <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded">
                        {summary.original_length} → {summary.summary_length} chars
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 mb-3">{summary.summary}</p>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="useSummary"
                        checked={useSummary}
                        onChange={(e) => setUseSummary(e.target.checked)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <label htmlFor="useSummary" className="text-sm text-gray-700">
                        Use summary for analysis instead of original text
                      </label>
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={analyzing}
                  className="w-full"
                >
                  {analyzing ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-5 h-5 mr-2" />
                      Analyze Feedback
                    </>
                  )}
                </Button>
              </form>

              {result && (
                <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="font-semibold text-gray-800 mb-3">Analysis Result</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Sentiment:</span>
                      <Badge variant={getSentimentVariant(result.sentiment)}>
                        {result.sentiment}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Confidence:</span>
                      <span className="font-semibold">{(result.confidence * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              {recentFeedback.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No feedback analyzed yet</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {recentFeedback.map((feedback) => (
                    <div key={feedback._id} className="p-3 border border-gray-200 rounded-lg">
                      <p className="text-sm text-gray-700 mb-2 line-clamp-2">{feedback.text}</p>
                      <div className="flex justify-between items-center">
                        <Badge variant={getSentimentVariant(feedback.sentiment)}>
                          {feedback.sentiment}
                        </Badge>
                        <span className="text-xs text-gray-500">
                          {new Date(feedback.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Upload className="w-5 h-5 mr-2 text-indigo-600" />
                Bulk Analyze Feedback
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBulkAnalyze} className="space-y-4">
                <Textarea
                  label="Enter multiple feedback items (one per line)"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder="Enter multiple feedback items, one per line..."
                  required
                  className="h-64"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={bulkAnalyzing}
                  className="w-full"
                >
                  {bulkAnalyzing ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Analyzing All...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-5 h-5 mr-2" />
                      Analyze All Feedback
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bulk Analysis Results</CardTitle>
            </CardHeader>
            <CardContent>
              {bulkResults.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No bulk analysis performed yet</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {bulkResults.map((result, index) => (
                    <div key={index} className="p-3 border border-gray-200 rounded-lg">
                      <p className="text-sm text-gray-700 mb-2 line-clamp-2">{result.text}</p>
                      <div className="flex justify-between items-center">
                        <Badge variant={getSentimentVariant(result.sentiment)}>
                          {result.sentiment}
                        </Badge>
                        <span className="text-xs text-gray-500">
                          {result.confidence ? `${(result.confidence * 100).toFixed(1)}%` : 'N/A'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
