import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Plus, Edit2, Trash2, BookOpen, Clock, Users, Loader2 } from 'lucide-react';
import { coursesApi, usersApi } from '../services/api-servisi';

interface Course {
  id: string;
  title: string;
  description: string;
  teacherId: string;
  teacherName: string;
  duration: string;
  students: number;
  status: 'active' | 'inactive';
}

interface Teacher {
  id: string;
  name: string;
}

export default function CourseManagement() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formTeacherId, setFormTeacherId] = useState('');
  const [formDuration, setFormDuration] = useState('');
  const [formStatus, setFormStatus] = useState<'active' | 'inactive'>('active');

  const [courses, setCourses] = useState<Course[]>([]);

  const fetchCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await coursesApi.getAll();
      if (result.success && result.data) {
        const coursesData = Array.isArray(result.data) ? result.data : [];
        setCourses(coursesData);
      } else {
        setError(result.message || 'Dersler yüklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setLoading(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const result = await usersApi.getAll({ role: 'teacher', status: 'active' });
      if (result.success && result.data) {
        const teachersData = Array.isArray(result.data) ? result.data : [];
        setTeachers(teachersData);
      }
    } catch (err) {
    }
  };

  useEffect(() => {
    fetchCourses();
    if (user?.role === 'admin') {
      fetchTeachers();
    }
  }, [user]);

  const canManageCourse = (course: Course) => {
    if (user?.role === 'admin') return true;
    if (user?.role === 'teacher' && course.teacherId === user.id) return true;
    return false;
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (confirm('Bu dersi silmek istediğinizden emin misiniz?')) {
      try {
        const result = await coursesApi.delete(courseId);
        if (result.success) {
          setCourses(courses.filter(c => c.id !== courseId));
          setSuccessMessage('Ders başarıyla silindi');
          setTimeout(() => setSuccessMessage(null), 3000);
        } else {
          setError(result.message || 'Ders silinemedi');
        }
      } catch (err) {
        setError('Sunucu hatası oluştu');
      }
    }
  };

  const handleEditCourse = (course: Course) => {
    setEditingCourse(course);
    setFormTitle(course.title);
    setFormDescription(course.description);
    setFormTeacherId(course.teacherId);
    setFormDuration(course.duration);
    setFormStatus(course.status);
    setShowModal(true);
  };

  const handleOpenAddModal = () => {
    setEditingCourse(null);
    setFormTitle('');
    setFormDescription('');
    setFormTeacherId(teachers.length > 0 ? teachers[0].id : '');
    setFormDuration('');
    setFormStatus('active');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (editingCourse) {
        const result = await coursesApi.update(editingCourse.id, {
          title: formTitle,
          description: formDescription,
          teacherId: parseInt(formTeacherId),
          duration: formDuration,
          status: formStatus,
        });
        if (result.success) {
          setSuccessMessage('Ders başarıyla güncellendi');
          fetchCourses();
          setShowModal(false);
          setEditingCourse(null);
        } else {
          setError(result.message || 'Ders güncellenemedi');
        }
      } else {
        const result = await coursesApi.create({
          title: formTitle,
          description: formDescription,
          teacherId: parseInt(formTeacherId),
          duration: formDuration,
          status: formStatus,
        });
        if (result.success) {
          setSuccessMessage('Ders başarıyla eklendi');
          fetchCourses();
          setShowModal(false);
          setEditingCourse(null);
        } else {
          setError(result.message || 'Ders eklenemedi');
        }
      }
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCourses = courses.filter(course => {
    if (user?.role === 'admin') return true;
    if (user?.role === 'teacher') return course.teacherId === user.id;
    return course.status === 'active';
  });

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">Dersler yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Ders Yönetimi</h1>
          <p className="text-gray-600">
            {user?.role === 'admin' && 'Tüm dersleri görüntüle ve yönet'}
            {user?.role === 'teacher' && 'Derslerinizi görüntüleyin'}
            {user?.role === 'student' && 'Kayıtlı olduğunuz dersler'}
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Ders Ekle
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((course) => (
          <div key={course.id} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
            <div className="bg-gradient-to-r from-indigo-500 to-purple-600 h-32 flex items-center justify-center">
              <BookOpen className="w-12 h-12 text-white" />
            </div>
            <div className="p-6">
              <h3 className="text-gray-900 mb-2">{course.title}</h3>
              <p className="text-gray-600 mb-4 line-clamp-2">{course.description}</p>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-gray-600">
                  <Users className="w-4 h-4" />
                  <span>{course.teacherName}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>{course.duration}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Users className="w-4 h-4" />
                  <span>{course.students} öğrenci</span>
                </div>
              </div>

              {canManageCourse(course) && (
                <div className="flex gap-2 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => handleEditCourse(course)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                    Düzenle
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => handleDeleteCourse(course.id)}
                      className="px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Course Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-gray-900 mb-4">
              {editingCourse ? 'Ders Düzenle' : 'Yeni Ders Ekle'}
            </h2>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="block text-gray-700 mb-2">Ders Adı</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ders adını girin"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Açıklama</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ders açıklaması"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Sorumlu Öğretmen</label>
                {teachers.length === 0 ? (
                  <div className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600">
                    Sistem'de aktif öğretmen bulunmamaktadır
                  </div>
                ) : (
                  <select 
                    value={formTeacherId}
                    onChange={(e) => setFormTeacherId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    required
                  >
                    <option value="">Öğretmen seçin</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Süre</label>
                <input
                  type="text"
                  value={formDuration}
                  onChange={(e) => setFormDuration(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Örn: 12 Hafta"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Durum</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as 'active' | 'inactive')}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Pasif</option>
                </select>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    setEditingCourse(null);
                  }}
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
                  {editingCourse ? 'Güncelle' : 'Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

