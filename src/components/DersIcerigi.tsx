import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Plus, FileText, Video, File, Bell, Edit2, Trash2, Loader2 } from 'lucide-react';
import { contentApi, coursesApi } from '../services/api-servisi';

interface Content {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  type: 'video' | 'pdf' | 'text' | 'announcement' | 'file';
  content: string;
  createdBy: string;
  createdDate: string;
}

interface Course {
  id: string;
  title: string;
}

export default function CourseContent() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);

  // Form state
  const [formCourseId, setFormCourseId] = useState('');
  const [formType, setFormType] = useState<'video' | 'pdf' | 'text' | 'announcement' | 'file'>('video');
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');

  const [contents, setContents] = useState<Content[]>([]);

  const fetchContents = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await contentApi.getAll();
      if (result.success && result.data) {
        const contentsData = Array.isArray(result.data) ? result.data : [];
        setContents(contentsData);
      } else {
        setError(result.message || 'İçerikler yüklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      const result = await coursesApi.getAll();
      if (result.success && result.data) {
        setCourses(Array.isArray(result.data) ? result.data : []);
      }
    } catch (err) {
    }
  };

  useEffect(() => {
    fetchContents();
    fetchCourses();
  }, [user]);

  const handleDeleteContent = async (contentId: string) => {
    if (confirm('Bu içeriği silmek istediğinizden emin misiniz?')) {
      try {
        const result = await contentApi.delete(contentId);
        if (result.success) {
          setContents(contents.filter(c => c.id !== contentId));
          setSuccessMessage('İçerik başarıyla silindi');
          setTimeout(() => setSuccessMessage(null), 3000);
        } else {
          setError(result.message || 'İçerik silinemedi');
        }
      } catch (err) {
        setError('Sunucu hatası oluştu');
      }
    }
  };

  const handleCreateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await contentApi.create({
        courseId: parseInt(formCourseId),
        type: formType,
        title: formTitle,
        content: formContent,
      });

      if (result.success) {
        setSuccessMessage('İçerik başarıyla eklendi');
        fetchContents();
        setShowModal(false);
        setFormTitle('');
        setFormContent('');
      } else {
        setError(result.message || 'İçerik eklenemedi');
      }
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddModal = () => {
    setFormCourseId(courses.length > 0 ? courses[0].id : '');
    setFormType('video');
    setFormTitle('');
    setFormContent('');
    setShowModal(true);
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case 'video': return Video;
      case 'pdf': return File;
      case 'text': return FileText;
      case 'announcement': return Bell;
      default: return File;
    }
  };

  const getContentTypeLabel = (type: string) => {
    const labels = {
      video: 'Video',
      pdf: 'PDF',
      text: 'Metin',
      announcement: 'Duyuru',
      file: 'Dosya',
    };
    return labels[type as keyof typeof labels] || type;
  };

  const canManageContent = (content: Content) => {
    if (user?.role === 'admin') return true;
    if (user?.role === 'teacher') return true; // In real app, check if teacher owns the course
    return false;
  };

  const filteredContents = contents.filter(content => {
    if (selectedCourse !== 'all' && content.courseId !== selectedCourse) return false;
    
    if (user?.role === 'student') {
      return true;
    }
    return true;
  });

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">İçerikler yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Ders İçerikleri</h1>
          <p className="text-gray-600">
            {user?.role === 'admin' && 'Tüm ders içeriklerini yönetin'}
            {user?.role === 'teacher' && 'Derslerinize içerik ekleyin ve yönetin'}
            {user?.role === 'student' && 'Ders materyallerine erişin'}
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            İçerik Ekle
          </button>
        )}
      </div>

      {/* Success/Error Messages */}
      {successMessage && (
        <div className="mb-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
          {successMessage}
        </div>
      )}
      {error && (
        <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div className="flex gap-4">
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="all">Tüm Dersler</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredContents.map((content) => {
          const Icon = getContentIcon(content.type);
          return (
            <div key={content.id} className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-lg ${
                  content.type === 'video' ? 'bg-red-100' :
                  content.type === 'pdf' ? 'bg-blue-100' :
                  content.type === 'announcement' ? 'bg-yellow-100' :
                  'bg-gray-100'
                }`}>
                  <Icon className={`w-6 h-6 ${
                    content.type === 'video' ? 'text-red-600' :
                    content.type === 'pdf' ? 'text-blue-600' :
                    content.type === 'announcement' ? 'text-yellow-600' :
                    'text-gray-600'
                  }`} />
                </div>
                
                <div className="flex-1">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="text-gray-900 mb-1">{content.title}</h3>
                      <div className="flex items-center gap-3 text-gray-600">
                        <span className="px-2 py-1 bg-gray-100 rounded text-xs">
                          {getContentTypeLabel(content.type)}
                        </span>
                        <span>{content.courseName}</span>
                      </div>
                    </div>
                    
                    {canManageContent(content) && (
                      <div className="flex gap-2">
                        <button className="p-2 hover:bg-blue-50 rounded-lg transition-colors">
                          <Edit2 className="w-4 h-4 text-blue-600" />
                        </button>
                        <button
                          onClick={() => handleDeleteContent(content.id)}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                    )}
                  </div>
                  
                  <p className="text-gray-700 mb-3">{content.content}</p>
                  
                  <div className="flex items-center gap-4 text-gray-500">
                    <span>Ekleyen: {content.createdBy}</span>
                    <span>•</span>
                    <span>{new Date(content.createdDate).toLocaleDateString('tr-TR')}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Content Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-gray-900 mb-4">Yeni İçerik Ekle</h2>
            <form className="space-y-4" onSubmit={handleCreateContent}>
              <div>
                <label className="block text-gray-700 mb-2">Ders Seç</label>
                <select 
                  value={formCourseId}
                  onChange={(e) => setFormCourseId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                >
                  <option value="">Ders seçin</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-gray-700 mb-2">İçerik Türü</label>
                <select 
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as any)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="video">Video</option>
                  <option value="pdf">PDF</option>
                  <option value="text">Metin</option>
                  <option value="announcement">Duyuru</option>
                  <option value="file">Dosya</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Başlık</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="İçerik başlığı"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">İçerik / Link</label>
                <textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="İçerik metni veya dosya linki"
                  required
                />
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  disabled={submitting}
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  disabled={submitting}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Ekle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

