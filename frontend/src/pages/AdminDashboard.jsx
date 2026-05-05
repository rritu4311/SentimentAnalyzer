import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';
import api from '../api/axios';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { Download, TrendingUp, MessageSquare, Users } from 'lucide-react';
import Button from '../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Spinner from '../components/ui/Spinner';

const COLORS = ['#6366f1', '#22c55e', '#ef4444', '#f59e0b'];

const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [sentimentDistribution, setSentimentDistribution] = useState([]);
  const [sentimentTrends, setSentimentTrends] = useState([]);
  const [keywords, setKeywords] = useState([]);
  const [userStats, setUserStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const [overviewRes, sentimentRes, trendsRes, keywordsRes, userStatsRes] = await Promise.all([
        api.get('/api/analytics/overview'),
        api.get('/api/analytics/sentiment-distribution'),
        api.get('/api/analytics/sentiment-trends?days=30'),
        api.get('/api/analytics/keywords?limit=15'),
        api.get('/api/analytics/user-stats')
      ]);

      setOverview(overviewRes.data);
      setSentimentDistribution(sentimentRes.data);
      setSentimentTrends(trendsRes.data);
      setKeywords(keywordsRes.data);
      setUserStats(userStatsRes.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
      addToast('Error fetching analytics data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      const response = await api.get('/api/analytics/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'feedback-export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      addToast('Data exported successfully!', 'success');
    } catch (error) {
      console.error('Error exporting data:', error);
      addToast('Error exporting data', 'error');
    }
  };

  const formatTrendData = () => {
    const dates = [...new Set(sentimentTrends.map(t => t._id.date))];
    return dates.map(date => {
      const dayData = sentimentTrends.filter(t => t._id.date === date);
      return {
        date,
        positive: dayData.find(t => t._id.sentiment === 'positive')?.count || 0,
        negative: dayData.find(t => t._id.sentiment === 'negative')?.count || 0,
        neutral: dayData.find(t => t._id.sentiment === 'neutral')?.count || 0
      };
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard</h1>
        <Button
          onClick={handleExport}
          variant="success"
          className="flex items-center space-x-2"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </Button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Total Feedback</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{overview?.totalFeedback || 0}</p>
              </div>
              <MessageSquare className="w-10 h-10 text-indigo-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Positive</p>
                <p className="text-3xl font-bold text-green-600 mt-1">{overview?.positiveCount || 0}</p>
              </div>
              <TrendingUp className="w-10 h-10 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Negative</p>
                <p className="text-3xl font-bold text-red-600 mt-1">{overview?.negativeCount || 0}</p>
              </div>
              <TrendingUp className="w-10 h-10 text-red-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Recent (7 days)</p>
                <p className="text-3xl font-bold text-blue-600 mt-1">{overview?.recentFeedback || 0}</p>
              </div>
              <Users className="w-10 h-10 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sentiment Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={sentimentDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                  nameKey="_id"
                >
                  {sentimentDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sentiment Trends (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={formatTrendData()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="positive" stroke="#22c55e" name="Positive" />
                <Line type="monotone" dataKey="negative" stroke="#ef4444" name="Negative" />
                <Line type="monotone" dataKey="neutral" stroke="#6366f1" name="Neutral" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Keywords and User Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Keywords</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={keywords}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="_id" angle={-45} textAnchor="end" height={100} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>User Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3 text-gray-600">User</th>
                    <th className="text-center py-2 px-3 text-gray-600">Total</th>
                    <th className="text-center py-2 px-3 text-gray-600">Positive</th>
                    <th className="text-center py-2 px-3 text-gray-600">Negative</th>
                  </tr>
                </thead>
                <tbody>
                  {userStats.slice(0, 5).map((stat, index) => (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="py-2 px-3">
                        <div>
                          <p className="font-medium text-gray-800">{stat.userName}</p>
                          <p className="text-xs text-gray-500">{stat.userEmail}</p>
                        </div>
                      </td>
                      <td className="text-center py-2 px-3 font-semibold">{stat.totalFeedback}</td>
                      <td className="text-center py-2 px-3 text-green-600">{stat.positiveCount}</td>
                      <td className="text-center py-2 px-3 text-red-600">{stat.negativeCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
