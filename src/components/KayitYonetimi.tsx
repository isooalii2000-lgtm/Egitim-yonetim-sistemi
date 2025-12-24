import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Plus, X, Search, UserPlus, Loader2 } from 'lucide-react';
import { enrollmentsApi, usersApi, coursesApi } from '../services/api-servisi';

interface Enrollment {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseName: string;
  enrolledDate: string;
  status: 'active' | 'completed';
}

interface Student {
  id: string;
  name: string;
}

interface Course {
  id: string;
  title: string;
}

export default function EnrollmentManagement() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);

  // Form state
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const fetchEnrollments = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await enrollmentsApi.getAll();
      if (result.success && result.data) {
        setEnrollments(Array.isArray(result.data) ? result.data : []);
      } else {
        setError(result.message || 'Kayıtlar yüklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentsAndCourses = async () => {
    try {
      const [studentsResult, coursesResult] = await Promise.all([
        usersApi.getAll(),
        coursesApi.getAll()
      ]);
      
      if (studentsResult.success && studentsResult.data) {
        const studentUsers = (Array.isArray(studentsResult.data) ? studentsResult.data : [])
          .filter((u: any) => u.role === 'student');
        setStudents(studentUsers);
      }
      
      if (coursesResult.success && coursesResult.data) {
        setCourses(Array.isArray(coursesResult.data) ? coursesResult.data : []);
      }
    } catch (err) {
    }
  };

  useEffect(() => {
    fetchEnrollments();
    if (user?.role === 'admin') {
      fetchStudentsAndCourses();
    }
  }, [user]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !selectedCourseId) return;

    setSubmitting(true);
    setError(null);

    try {
      const result = await enrollmentsApi.create({
        studentId: parseInt(selectedStudentId),
        courseId: parseInt(selectedCourseId)
      });

      if (result.success) {
        setSuccessMessage('Öğrenci başarıyla kaydedildi');
        setShowModal(false);
        setSelectedStudentId('');
        setSelectedCourseId('');
        fetchEnrollments();
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.message || 'Kayıt işlemi başarısız');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnenroll = async (enrollmentId: string) => {
    if (!confirm('Bu öğrenciyi dersten çıkarmak istediğinizden emin misiniz?')) return;

    try {
      const result = await enrollmentsApi.delete(enrollmentId);
      if (result.success) {
        setSuccessMessage('Öğrenci dersten çıkarıldı');
        fetchEnrollments();
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.message || 'İşlem başarısız');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    }
  };

  const filteredEnrollments = enrollments.filter(enrollment => {
    const matchesSearch = 
      enrollment.studentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      enrollment.courseName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Kayıt İşlemleri</h1>
          <p className="text-gray-600">
            {user?.role === 'admin' && 'Öğrenci-ders eşleştirmelerini yönetin'}
            {user?.role === 'teacher' && 'Derslerinize kayıtlı öğrencileri görüntüleyin'}
            {user?.role === 'student' && 'Ders kayıtlarınızı görüntüleyin'}
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Öğrenci Ekle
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
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Öğrenci veya ders ara..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-gray-700">Öğrenci</th>
              <th className="px-6 py-3 text-left text-gray-700">Ders</th>
              <th className="px-6 py-3 text-left text-gray-700">Kayıt Tarihi</th>
              <th className="px-6 py-3 text-left text-gray-700">Durum</th>
              {user?.role === 'admin' && (
                <th className="px-6 py-3 text-left text-gray-700">İşlemler</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredEnrollments.map((enrollment) => (
              <tr key={enrollment.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                      <span className="text-white">
                        {enrollment.studentName.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <span className="text-gray-900">{enrollment.studentName}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-gray-700">{enrollment.courseName}</td>
                <td className="px-6 py-4 text-gray-700">
                  {new Date(enrollment.enrolledDate).toLocaleDateString('tr-TR')}
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-3 py-1 rounded-full ${
                    enrollment.status === 'active' 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-gray-100 text-gray-700'
                  }`}>
                    {enrollment.status === 'active' ? 'Aktif' : 'Tamamlandı'}
                  </span>
                </td>
                {user?.role === 'admin' && (
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleUnenroll(enrollment.id)}
                      className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
                    >
                      <X className="w-4 h-4" />
                      Çıkar
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Enroll Student Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-gray-900 mb-4">Öğrenci Derse Ekle</h2>
            <form className="space-y-4" onSubmit={handleEnroll}>
              <div>
                <label className="block text-gray-700 mb-2">Öğrenci Seç</label>
                <select 
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                >
                  <option value="">Öğrenci seçin</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>{student.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-gray-700 mb-2">Ders Seç</label>
                <select 
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                >
                  <option value="">Ders seçin</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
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
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? 'Ekleniyor...' : 'Ekle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

