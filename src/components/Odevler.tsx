import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Plus, Clock, CheckCircle, XCircle, Eye, Upload, Loader2 } from 'lucide-react';
import { assignmentsApi, coursesApi } from '../services/api-servisi';

interface Assignment {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  description: string;
  dueDate: string;
  totalPoints: number;
  status: 'pending' | 'submitted' | 'graded';
  grade?: number;
  feedback?: string;
  submittedDate?: string;
  submissionCount?: number;
}

interface Course {
  id: string;
  title: string;
}

export default function Assignments() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);

  // Form state for creating assignment
  const [formCourseId, setFormCourseId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formTotalPoints, setFormTotalPoints] = useState('100');

  // Form state for submitting
  const [submitLink, setSubmitLink] = useState('');
  const [submitNotes, setSubmitNotes] = useState('');

  const [assignments, setAssignments] = useState<Assignment[]>([]);

  const fetchAssignments = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await assignmentsApi.getAll();
      if (result.success && result.data) {
        const assignmentsData = Array.isArray(result.data) ? result.data : [];
        setAssignments(assignmentsData);
      } else {
        setError(result.message || 'Ödevler yüklenemedi');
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
      console.error('Error fetching courses:', err);
    }
  };
  useEffect(() => {
    fetchAssignments();
    if (user?.role === 'admin' || user?.role === 'teacher') {
      fetchCourses();
    }
  }, [user]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await assignmentsApi.create({
        courseId: parseInt(formCourseId),
        title: formTitle,
        description: formDescription,
        dueDate: formDueDate,
        totalPoints: parseInt(formTotalPoints),
      });

      if (result.success) {
        setSuccessMessage('Ödev başarıyla oluşturuldu');
        fetchAssignments();
        setShowModal(false);
        setFormTitle('');
        setFormDescription('');
        setFormDueDate('');
        setFormTotalPoints('100');
      } else {
        setError(result.message || 'Ödev oluşturulamadı');
      }
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    
    setSubmitting(true);
    setError(null);

    try {
      const result = await assignmentsApi.submit(selectedAssignment.id, {
        submissionUrl: submitLink,
        submissionNotes: submitNotes,
      });

      if (result.success) {
        setSuccessMessage('Ödev başarıyla teslim edildi');
        fetchAssignments();
        setShowSubmitModal(false);
        setSelectedAssignment(null);
        setSubmitLink('');
        setSubmitNotes('');
      } else {
        setError(result.message || 'Ödev teslim edilemedi');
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
    setFormTitle('');
    setFormDescription('');
    setFormDueDate('');
    setFormTotalPoints('100');
    setShowModal(true);
  };

  const getDaysRemaining = (dueDate: string) => {
    const today = new Date();
    const due = new Date(dueDate);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'submitted':
        return 'bg-blue-100 text-blue-700';
      case 'graded':
        return 'bg-green-100 text-green-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels = {
      pending: 'Bekliyor',
      submitted: 'Teslim Edildi',
      graded: 'Notlandırıldı',
    };
    return labels[status as keyof typeof labels] || status;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">Ödevler yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Ödevler</h1>
          <p className="text-gray-600">
            {user?.role === 'admin' && 'Tüm ödevleri görüntüle ve yönet'}
            {user?.role === 'teacher' && 'Ödev oluştur ve öğrenci teslimlerini değerlendir'}
            {user?.role === 'student' && 'Ödevlerinizi görüntüleyin ve teslim edin'}
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Ödev Oluştur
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

      <div className="grid grid-cols-1 gap-4">
        {assignments.map((assignment) => {
          const daysRemaining = getDaysRemaining(assignment.dueDate);
          const isOverdue = daysRemaining < 0 && assignment.status === 'pending';

          return (
            <div key={assignment.id} className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-start gap-3 mb-2">
                    <h3 className="text-gray-900">{assignment.title}</h3>
                    <span className={`px-2 py-1 rounded-full text-xs ${getStatusBadge(assignment.status)}`}>
                      {getStatusLabel(assignment.status)}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-2">{assignment.description}</p>
                  <p className="text-gray-600">{assignment.courseName}</p>
                </div>
                
                <div className="text-right">
                  <p className="text-gray-900">{assignment.totalPoints} Puan</p>
                  {assignment.status === 'graded' && assignment.grade && (
                    <p className="text-green-600">{assignment.grade} / {assignment.totalPoints}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 mb-4 text-gray-600">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  <span>Son Tarih: {new Date(assignment.dueDate).toLocaleDateString('tr-TR')}</span>
                </div>
                {assignment.status === 'pending' && (
                  <span className={isOverdue ? 'text-red-600' : 'text-gray-600'}>
                    {isOverdue ? `${Math.abs(daysRemaining)} gün gecikmiş` : `${daysRemaining} gün kaldı`}
                  </span>
                )}
                {assignment.submittedDate && (
                  <span>Teslim: {new Date(assignment.submittedDate).toLocaleDateString('tr-TR')}</span>
                )}
              </div>

              {assignment.feedback && (
                <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-gray-700">Geri Bildirim:</p>
                  <p className="text-gray-900">{assignment.feedback}</p>
                </div>
              )}

              <div className="flex gap-2">
                {user?.role === 'student' && assignment.status === 'pending' && (
                  <button
                    onClick={() => {
                      setSelectedAssignment(assignment);
                      setShowSubmitModal(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    Teslim Et
                  </button>
                )}
                {(user?.role === 'admin' || user?.role === 'teacher') && (
                  <button className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors">
                    <Eye className="w-4 h-4" />
                    Teslimleri Görüntüle ({assignment.submissionCount || 0})
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Assignment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-gray-900 mb-4">Yeni Ödev Oluştur</h2>
            <form className="space-y-4" onSubmit={handleCreateAssignment}>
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
                <label className="block text-gray-700 mb-2">Ödev Başlığı</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ödev başlığı"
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
                  placeholder="Ödev açıklaması ve talimatları"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-700 mb-2">Son Teslim Tarihi</label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-gray-700 mb-2">Toplam Puan</label>
                  <input
                    type="number"
                    value={formTotalPoints}
                    onChange={(e) => setFormTotalPoints(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="100"
                    required
                  />
                </div>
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
                  Oluştur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit Assignment Modal */}
      {showSubmitModal && selectedAssignment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-gray-900 mb-4">Ödev Teslimi</h2>
            <p className="text-gray-600 mb-4">{selectedAssignment.title}</p>
            <form className="space-y-4" onSubmit={handleSubmitAssignment}>
              <div>
                <label className="block text-gray-700 mb-2">Dosya Yükle veya Link Ekle</label>
                <input
                  type="text"
                  value={submitLink}
                  onChange={(e) => setSubmitLink(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="GitHub linki, Google Drive vb."
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Açıklama (Opsiyonel)</label>
                <textarea
                  value={submitNotes}
                  onChange={(e) => setSubmitNotes(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Ödeviniz hakkında notlar..."
                />
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowSubmitModal(false);
                    setSelectedAssignment(null);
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
                  Teslim Et
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

