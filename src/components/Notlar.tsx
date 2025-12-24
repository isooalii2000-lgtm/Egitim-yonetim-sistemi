import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { TrendingUp, TrendingDown, Award, BookOpen, Loader2 } from 'lucide-react';
import { gradesApi, coursesApi, usersApi } from '../services/api-servisi';

interface Grade {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseName: string;
  type: 'assignment' | 'exam' | 'project' | 'attendance';
  title: string;
  score: number;
  maxScore: number;
  date: string;
}

interface Course {
  id: string;
  title: string;
}

interface Student {
  id: string;
  name: string;
}

export default function Grades() {
  const { user } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  const [grades, setGrades] = useState<Grade[]>([]);

  const fetchGrades = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await gradesApi.getAll();
      if (result.success && result.data) {
        const gradesData = Array.isArray(result.data) ? result.data : [];
        setGrades(gradesData);
      } else {
        setError(result.message || 'Notlar yüklenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setLoading(false);
    }
  };

  const fetchFilters = async () => {
    try {
      const [coursesResult, studentsResult] = await Promise.all([
        coursesApi.getAll(),
        usersApi.getAll({ role: 'student' })
      ]);
      
      if (coursesResult.success && coursesResult.data) {
        setCourses(Array.isArray(coursesResult.data) ? coursesResult.data : []);
      }
      if (studentsResult.success && studentsResult.data) {
        setStudents(Array.isArray(studentsResult.data) ? studentsResult.data : []);
      }
    } catch (err) {
    }
  };

  useEffect(() => {
    fetchGrades();
    if (user?.role === 'admin' || user?.role === 'teacher') {
      fetchFilters();
    }
  }, [user]);

  const getTypeLabel = (type: string) => {
    const labels = {
      assignment: 'Ödev',
      exam: 'Sınav',
      project: 'Proje',
      attendance: 'Devam',
    };
    return labels[type as keyof typeof labels] || type;
  };

  const getTypeBadge = (type: string) => {
    const badges = {
      assignment: 'bg-blue-100 text-blue-700',
      exam: 'bg-purple-100 text-purple-700',
      project: 'bg-green-100 text-green-700',
      attendance: 'bg-yellow-100 text-yellow-700',
    };
    return badges[type as keyof typeof badges] || 'bg-gray-100 text-gray-700';
  };

  const getPercentage = (score: number, maxScore: number) => {
    return Math.round((score / maxScore) * 100);
  };

  const filteredGrades = grades.filter(grade => {
    if (user?.role === 'student') {
      return grade.studentId === user.id;
    }
    
    if (selectedCourse !== 'all' && grade.courseId !== selectedCourse) return false;
    if (selectedStudent !== 'all' && grade.studentId !== selectedStudent) return false;
    
    return true;
  });

  const calculateCourseAverage = () => {
    if (filteredGrades.length === 0) return 0;
    const total = filteredGrades.reduce((sum, grade) => sum + getPercentage(grade.score, grade.maxScore), 0);
    return Math.round(total / filteredGrades.length);
  };

  const getCourseGrades = () => {
    const courseMap = new Map();
    filteredGrades.forEach(grade => {
      if (!courseMap.has(grade.courseId)) {
        courseMap.set(grade.courseId, { name: grade.courseName, grades: [] });
      }
      courseMap.get(grade.courseId).grades.push(grade);
    });
    
    return Array.from(courseMap.values()).map(course => {
      const avg = course.grades.reduce((sum: number, g: Grade) => sum + getPercentage(g.score, g.maxScore), 0) / course.grades.length;
      return { ...course, average: Math.round(avg) };
    });
  };

  const courseGrades = getCourseGrades();

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">Notlar yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-gray-900 mb-2">Not Takibi</h1>
        <p className="text-gray-600">
          {user?.role === 'admin' && 'Tüm notları görüntüle ve düzenle'}
          {user?.role === 'teacher' && 'Öğrenci notlarını gir ve güncelle'}
          {user?.role === 'student' && 'Notlarınızı görüntüleyin'}
        </p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      {user?.role === 'student' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-600">Genel Ortalama</p>
              <Award className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-gray-900">{calculateCourseAverage()}</p>
            <div className="flex items-center gap-1 text-green-600 mt-2">
              <TrendingUp className="w-4 h-4" />
              <span>+5% son aydan</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-600">Toplam Ders</p>
              <BookOpen className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-gray-900">{courseGrades.length}</p>
            <p className="text-gray-600 mt-2">{filteredGrades.length} değerlendirme</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-gray-600">En Yüksek Not</p>
              <Award className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-gray-900">
              {Math.max(...filteredGrades.map(g => getPercentage(g.score, g.maxScore)))}
            </p>
            <p className="text-gray-600 mt-2">%100 üzerinden</p>
          </div>
        </div>
      )}

      {(user?.role === 'admin' || user?.role === 'teacher') && (
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 mb-2">Ders Filtrele</label>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="all">Tüm Dersler</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-700 mb-2">Öğrenci Filtrele</label>
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="all">Tüm Öğrenciler</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {user?.role === 'student' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {courseGrades.map((course, index) => (
            <div key={index} className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-gray-900">{course.name}</h3>
                <span className={`text-2xl ${
                  course.average >= 85 ? 'text-green-600' :
                  course.average >= 70 ? 'text-blue-600' :
                  course.average >= 60 ? 'text-yellow-600' :
                  'text-red-600'
                }`}>
                  {course.average}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${
                    course.average >= 85 ? 'bg-green-600' :
                    course.average >= 70 ? 'bg-blue-600' :
                    course.average >= 60 ? 'bg-yellow-600' :
                    'bg-red-600'
                  }`}
                  style={{ width: `${course.average}%` }}
                ></div>
              </div>
              <p className="text-gray-600 mt-2">{course.grades.length} değerlendirme</p>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              {(user?.role === 'admin' || user?.role === 'teacher') && (
                <th className="px-6 py-3 text-left text-gray-700">Öğrenci</th>
              )}
              <th className="px-6 py-3 text-left text-gray-700">Ders</th>
              <th className="px-6 py-3 text-left text-gray-700">Değerlendirme</th>
              <th className="px-6 py-3 text-left text-gray-700">Tür</th>
              <th className="px-6 py-3 text-left text-gray-700">Puan</th>
              <th className="px-6 py-3 text-left text-gray-700">Yüzde</th>
              <th className="px-6 py-3 text-left text-gray-700">Tarih</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredGrades.map((grade) => {
              const percentage = getPercentage(grade.score, grade.maxScore);
              return (
                <tr key={grade.id} className="hover:bg-gray-50">
                  {(user?.role === 'admin' || user?.role === 'teacher') && (
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                          <span className="text-white text-xs">
                            {grade.studentName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-gray-900">{grade.studentName}</span>
                      </div>
                    </td>
                  )}
                  <td className="px-6 py-4 text-gray-700">{grade.courseName}</td>
                  <td className="px-6 py-4 text-gray-900">{grade.title}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-xs ${getTypeBadge(grade.type)}`}>
                      {getTypeLabel(grade.type)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-900">
                    {grade.score} / {grade.maxScore}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className={`${
                        percentage >= 85 ? 'text-green-600' :
                        percentage >= 70 ? 'text-blue-600' :
                        percentage >= 60 ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>
                        {percentage}%
                      </span>
                      {percentage >= 85 ? (
                        <TrendingUp className="w-4 h-4 text-green-600" />
                      ) : percentage < 60 ? (
                        <TrendingDown className="w-4 h-4 text-red-600" />
                      ) : null}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-700">
                    {new Date(grade.date).toLocaleDateString('tr-TR')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

