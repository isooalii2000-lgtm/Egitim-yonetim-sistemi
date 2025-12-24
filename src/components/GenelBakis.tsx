import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Users, BookOpen, ClipboardList, Award, TrendingUp, Calendar, Loader2 } from 'lucide-react';
import { overviewApi } from '../services/api-servisi';

interface OverviewStats {
  totalUsers: number;
  totalStudents: number;
  totalTeachers: number;
  totalAdmins: number;
  activeCourses: number;
  pendingAssignments: number;
  averageGrade: number;
  upcomingExams: number;
  enrolledCourses?: number;
  myAverageGrade?: number;
  myPendingAssignments?: number;
  myUpcomingExams?: number;
  myCourses?: number;
  myStudents?: number;
  pendingReviews?: number;
  weekExams?: number;
}

interface Activity {
  action: string;
  course: string;
  time: string;
}

interface Event {
  title: string;
  date: string;
  time: string;
}

export default function Overview() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [statsData, setStatsData] = useState<OverviewStats | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const statsResult = await overviewApi.getStats();
        if (statsResult.success && statsResult.data) {
          setStatsData(statsResult.data.stats);
        } else {
          setError(statsResult.message || 'İstatistikler yüklenemedi');
        }

        const activitiesResult = await overviewApi.getActivities();
        if (activitiesResult.success && activitiesResult.data) {
          setActivities(activitiesResult.data.activities || []);
        }

        const eventsResult = await overviewApi.getEvents();
        if (eventsResult.success && eventsResult.data) {
          setEvents(eventsResult.data.events || []);
        }
      } catch (err) {
        setError('Sunucu hatası oluştu');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getStatsForRole = () => {
    if (!statsData) return [];

    switch (user?.role) {
      case 'admin':
        return [
          { label: 'Toplam Kullanıcı', value: statsData.totalUsers.toString(), icon: Users, color: 'bg-blue-500' },
          { label: 'Aktif Dersler', value: statsData.activeCourses.toString(), icon: BookOpen, color: 'bg-green-500' },
          { label: 'Bekleyen Ödevler', value: statsData.pendingAssignments.toString(), icon: ClipboardList, color: 'bg-yellow-500' },
          { label: 'Ortalama Not', value: statsData.averageGrade.toFixed(1), icon: Award, color: 'bg-purple-500' },
        ];
      case 'teacher':
        return [
          { label: 'Derslerim', value: (statsData.myCourses || 0).toString(), icon: BookOpen, color: 'bg-green-500' },
          { label: 'Öğrenci Sayısı', value: (statsData.myStudents || 0).toString(), icon: Users, color: 'bg-blue-500' },
          { label: 'Bekleyen Değerlendirme', value: (statsData.pendingReviews || 0).toString(), icon: ClipboardList, color: 'bg-yellow-500' },
          { label: 'Bu Hafta Sınav', value: (statsData.weekExams || 0).toString(), icon: Calendar, color: 'bg-red-500' },
        ];
      case 'student':
        return [
          { label: 'Kayıtlı Dersler', value: (statsData.enrolledCourses || 0).toString(), icon: BookOpen, color: 'bg-green-500' },
          { label: 'Bekleyen Ödevler', value: (statsData.myPendingAssignments || 0).toString(), icon: ClipboardList, color: 'bg-yellow-500' },
          { label: 'Ortalama Notum', value: (statsData.myAverageGrade || 0).toFixed(1), icon: Award, color: 'bg-purple-500' },
          { label: 'Yaklaşan Sınavlar', value: (statsData.myUpcomingExams || 0).toString(), icon: Calendar, color: 'bg-red-500' },
        ];
      default:
        return [];
    }
  };

  const stats = getStatsForRole();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
          <p className="text-gray-600">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-lg">
          {error}
        </div>
      )}
      <div className="mb-8">
        <h1 className="text-gray-900 mb-2">Hoş Geldiniz, {user?.name}!</h1>
        <p className="text-gray-600">
          {user?.role === 'admin' && 'Sistem yönetim paneliniz'}
          {user?.role === 'teacher' && 'Öğretmen kontrol paneliniz'}
          {user?.role === 'student' && 'Öğrenci portalınız'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="w-6 h-6 text-white" />
              </div>
              <TrendingUp className="w-5 h-5 text-green-500" />
            </div>
            <p className="text-gray-600 mb-1">{stat.label}</p>
            <p className="text-gray-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-gray-900 mb-4">Son Aktiviteler</h2>
          <div className="space-y-4">
            {activities.length > 0 ? (
              activities.map((activity, index) => (
                <div key={index} className="flex items-start gap-3 pb-4 border-b border-gray-100 last:border-0">
                  <div className="w-2 h-2 bg-indigo-600 rounded-full mt-2"></div>
                  <div className="flex-1">
                    <p className="text-gray-900">{activity.action}</p>
                    <p className="text-gray-600">{activity.course}</p>
                    <p className="text-gray-500">{activity.time}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">Henüz aktivite bulunmuyor</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-gray-900 mb-4">Yaklaşan Etkinlikler</h2>
          <div className="space-y-4">
            {events.length > 0 ? (
              events.map((event, index) => (
                <div key={index} className="flex items-start gap-4 pb-4 border-b border-gray-100 last:border-0">
                  <div className="bg-indigo-50 p-3 rounded-lg text-center min-w-[60px]">
                    <p className="text-indigo-600">{event.date.split(' ')[0]}</p>
                    <p className="text-indigo-600">{event.date.split(' ')[1]}</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-900">{event.title}</p>
                    <p className="text-gray-600">{event.time}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-4">Yaklaşan etkinlik bulunmuyor</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

