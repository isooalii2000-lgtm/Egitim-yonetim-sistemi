import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Menu, LogOut, User, Bell, X } from 'lucide-react';
import { overviewApi } from '../services/api-servisi';

interface HeaderProps {
  onMenuClick: () => void;
}

interface Notification {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: string;
  read: boolean;
}

export default function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        const result = await overviewApi.getActivities();
        if (result.success && result.data?.activities) {
          let activities = result.data.activities;

          if (user?.role === 'teacher') {
            activities = activities.filter((activity: any) => 
              activity.action.includes('ödev') || 
              activity.action.includes('sınav') ||
              activity.action.includes('not') ||
              activity.action.includes('puanla')
            );
          } else if (user?.role === 'student') {
            activities = activities.filter((activity: any) => 
              activity.action.includes('puanlandı') || 
              activity.action.includes('not') ||
              activity.action.includes('ödev') ||
              activity.action.includes('sınav')
            );
          }

          const notificationsList = activities.map((activity: any, index: number) => {
            let type: 'info' | 'success' | 'warning' | 'error' = 'info';
            let customMessage = '';

            if (user?.role === 'admin') {
              if (activity.action.includes('puanlandı') || activity.action.includes('tamamlandı')) {
                type = 'success';
                customMessage = `✅ ${activity.course} dersinde aktivite tamamlandı`;
              } else if (activity.action.includes('ödev')) {
                type = 'warning';
                customMessage = `📝 ${activity.course} dersi ödev işlemi`;
              } else if (activity.action.includes('sınav')) {
                type = 'warning';
                customMessage = `📋 ${activity.course} dersi sınav işlemi`;
              } else {
                customMessage = `${activity.action}: ${activity.course}`;
              }
            } else if (user?.role === 'teacher') {
              if (activity.action.includes('puanlandı')) {
                type = 'success';
                customMessage = `✅ ${activity.course} dersi başarıyla pualandı`;
              } else if (activity.action.includes('ödev gönderildi')) {
                type = 'info';
                customMessage = `📥 ${activity.course} dersine yeni ödev gönderimi geldi`;
              } else if (activity.action.includes('sınav başladı')) {
                type = 'warning';
                customMessage = `🎯 ${activity.course} dersi sınav başladı`;
              } else if (activity.action.includes('ödev')) {
                type = 'info';
                customMessage = `📚 ${activity.course} dersi: ${activity.action}`;
              } else {
                customMessage = `${activity.action} - ${activity.course}`;
              }
            } else if (user?.role === 'student') {
              if (activity.action.includes('puanlandı')) {
                type = 'success';
                customMessage = `✅ Tebrikler! ${activity.course} dersinde ödeviniz pualandı`;
              } else if (activity.action.includes('not')) {
                type = 'success';
                customMessage = `📊 ${activity.course} dersinde yeni notunuz yayınlandı`;
              } else if (activity.action.includes('atandı')) {
                type = 'warning';
                customMessage = `📝 ${activity.course} dersine yeni ödev atandı`;
              } else if (activity.action.includes('sınav')) {
                type = 'warning';
                customMessage = `📋 ${activity.course} dersinde sınav var`;
              } else {
                customMessage = `${activity.action}: ${activity.course}`;
              }
            }

            return {
              id: `activity-${index}`,
              message: customMessage || `${activity.action}: ${activity.course}`,
              type,
              timestamp: activity.time,
              read: false,
            };
          });

          setNotifications(notificationsList);
        }
      } catch (error) {
        setLoading(false);
      }
    };

    fetchActivities();
  }, [user?.role]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications(notifications.map(n => 
      n.id === id ? { ...n, read: true } : n
    ));
  };

  const deleteNotification = (id: string) => {
    setNotifications(notifications.filter(n => n.id !== id));
  };

  const getTypeStyles = (type: string) => {
    const styles = {
      info: 'bg-blue-50 border-l-4 border-blue-500 text-blue-800',
      success: 'bg-green-50 border-l-4 border-green-500 text-green-800',
      warning: 'bg-yellow-50 border-l-4 border-yellow-500 text-yellow-800',
      error: 'bg-red-50 border-l-4 border-red-500 text-red-800',
    };
    return styles[type as keyof typeof styles] || styles.info;
  };

  const getRoleBadge = (role: string) => {
    const badges = {
      admin: 'bg-purple-100 text-purple-700',
      teacher: 'bg-blue-100 text-blue-700',
      student: 'bg-green-100 text-green-700',
    };
    return badges[role as keyof typeof badges] || 'bg-gray-100 text-gray-700';
  };

  const getRoleLabel = (role: string) => {
    const labels = {
      admin: 'Yönetici',
      teacher: 'Öğretmen',
      student: 'Öğrenci',
    };
    return labels[role as keyof typeof labels] || role;
  };

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onMenuClick}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <Menu className="w-6 h-6 text-gray-700" />
        </button>

        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Bildirimler"
            >
              <Bell className="w-6 h-6 text-gray-700" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Bildirim Paneli */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50">
                <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">Bildirimler</h3>
                  <button
                    onClick={() => setShowNotifications(false)}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {loading ? (
                    <div className="p-8 text-center text-gray-500">
                      <div className="animate-spin w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full mx-auto"></div>
                      <p className="mt-2">Yükleniyor...</p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                      <Bell className="w-10 h-10 mx-auto mb-2 opacity-50" />
                      <p>Bildirim bulunmuyor</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-200">
                      {notifications.map(notification => (
                        <div
                          key={notification.id}
                          className={`p-4 ${getTypeStyles(notification.type)} cursor-pointer hover:opacity-80 transition-opacity ${
                            !notification.read ? 'bg-opacity-100 font-medium' : 'bg-opacity-50'
                          }`}
                          onClick={() => markAsRead(notification.id)}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <p className="text-sm">{notification.message}</p>
                              <p className="text-xs mt-1 opacity-75">{notification.timestamp}</p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notification.id);
                              }}
                              className="p-1 hover:bg-gray-300 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {notifications.length > 0 && (
                  <div className="p-3 border-t border-gray-200 text-center">
                    <button
                      onClick={() => {
                        setNotifications(notifications.map(n => ({ ...n, read: true })));
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                    >
                      Tümünü okundu olarak işaretle
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-gray-900">{user?.name}</p>
              <span className={`inline-block px-2 py-1 rounded text-xs ${getRoleBadge(user?.role || '')}`}>
                {getRoleLabel(user?.role || '')}
              </span>
            </div>
            
            <button
              onClick={() => navigate('/profile')}
              className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center hover:bg-indigo-700 transition-colors"
            >
              <User className="w-5 h-5 text-white" />
            </button>

            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-50 rounded-lg transition-colors"
              title="Çıkış Yap"
            >
              <LogOut className="w-5 h-5 text-red-600" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

