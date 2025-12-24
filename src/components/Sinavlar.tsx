import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/KimlikDogrulamaBaglami';
import { Plus, Clock, PlayCircle, Eye, Edit2, Trash2, Loader2, X, CheckCircle } from 'lucide-react';
import { examsApi, coursesApi } from '../services/api-servisi';

interface ExamQuestion {
  id?: string;
  questionText: string;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer';
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer: string;
  points: number;
}

interface Exam {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  description: string;
  date: string;
  expirationDate?: string;
  duration: number;
  totalPoints: number;
  questionCount: number;
  status: 'upcoming' | 'active' | 'completed';
  score?: number;
  attemptDate?: string;
}

interface Course {
  id: string;
  title: string;
}

export default function Exams() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [showExamModal, setShowExamModal] = useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [currentStep, setCurrentStep] = useState<'details' | 'questions'>('details');

  const [formCourseId, setFormCourseId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formExpirationDate, setFormExpirationDate] = useState('');
  const [formDuration, setFormDuration] = useState('90');

  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<ExamQuestion>({
    questionText: '',
    questionType: 'multiple_choice',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctAnswer: '',
    points: 10,
  });
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [existingQuestions, setExistingQuestions] = useState<ExamQuestion[]>([]);

  const [exams, setExams] = useState<Exam[]>([]);

  const fetchExams = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await examsApi.getAll();
      if (result.success && result.data) {
        const examsData = Array.isArray(result.data) ? result.data : [];
        setExams(examsData);
      } else {
        setError(result.message || 'Sınavlar yüklenemedi');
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

  const fetchExamQuestions = async (examId: string) => {
    try {
      const result = await examsApi.getQuestions(examId);
      if (result.success && result.data) {
        setExistingQuestions(Array.isArray(result.data) ? result.data : []);
      }
    } catch (err) {
    }
  };

  useEffect(() => {
    fetchExams();
    if (user?.role === 'admin' || user?.role === 'teacher') {
      fetchCourses();
    }
  }, [user]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'upcoming':
        return 'bg-blue-100 text-blue-700';
      case 'active':
        return 'bg-green-100 text-green-700';
      case 'completed':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getStatusLabel = (status: string) => {
    const labels = {
      upcoming: 'Yaklaşan',
      active: 'Aktif',
      completed: 'Tamamlandı',
    };
    return labels[status as keyof typeof labels] || status;
  };

  const handleDeleteExam = async (examId: string) => {
    if (confirm('Bu sınavı silmek istediğinizden emin misiniz?')) {
      try {
        const result = await examsApi.delete(examId);
        if (result.success) {
          setExams(exams.filter(e => e.id !== examId));
          setSuccessMessage('Sınav başarıyla silindi');
          setTimeout(() => setSuccessMessage(null), 3000);
        } else {
          setError(result.message || 'Sınav silinemedi');
        }
      } catch (err) {
        setError('Sunucu hatası oluştu');
      }
    }
  };

  const handleAddQuestion = () => {
    if (!currentQuestion.questionText || !currentQuestion.correctAnswer) {
      setError('Lütfen soru metni ve doğru cevabı girin');
      return;
    }

    if (currentQuestion.questionType === 'multiple_choice' && 
        (!currentQuestion.optionA || !currentQuestion.optionB)) {
      setError('Çoktan seçmeli sorular için en az 2 seçenek gerekli');
      return;
    }

    if (editingQuestionIndex !== null) {
      const updatedQuestions = [...questions];
      updatedQuestions[editingQuestionIndex] = currentQuestion;
      setQuestions(updatedQuestions);
      setEditingQuestionIndex(null);
    } else {
      setQuestions([...questions, currentQuestion]);
    }

    setCurrentQuestion({
      questionText: '',
      questionType: 'multiple_choice',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctAnswer: '',
      points: 10,
    });
    setError(null);
  };

  const handleEditQuestion = (index: number) => {
    setCurrentQuestion(questions[index]);
    setEditingQuestionIndex(index);
  };

  const handleRemoveQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (currentStep === 'details') {
      setCurrentStep('questions');
      return;
    }

    if (questions.length === 0) {
      setError('En az bir soru eklemelisiniz');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const calculatedTotalPoints = questions.reduce((sum, q) => sum + q.points, 0);

      const examResult = await examsApi.create({
        courseId: parseInt(formCourseId),
        title: formTitle,
        description: formDescription,
        examDate: formDate,
        expirationDate: formExpirationDate || null,
        duration: parseInt(formDuration),
        totalPoints: calculatedTotalPoints,
        questionCount: questions.length,
      });

      if (examResult.success && examResult.data) {
        const questionsResult = await examsApi.addQuestions(examResult.data.id, questions);

        if (questionsResult.success) {
          setSuccessMessage('Sınav ve sorular başarıyla oluşturuldu');
          fetchExams();
          handleCloseModal();
        } else {
          setError('Sınav oluşturuldu ama sorular eklenemedi');
        }
      } else {
        setError(examResult.message || 'Sınav oluşturulamadı');
      }
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setCurrentStep('details');
    setQuestions([]);
    setFormTitle('');
    setFormDescription('');
    setFormDate('');
    setFormExpirationDate('');
    setFormDuration('90');
    setFormCourseId('');
    setEditingExam(null);
    setCurrentQuestion({
      questionText: '',
      questionType: 'multiple_choice',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctAnswer: '',
      points: 10,
    });
    setEditingQuestionIndex(null);
  };

  const handleEditExam = (exam: Exam) => {
    setEditingExam(exam);
    setFormCourseId(exam.courseId);
    setFormTitle(exam.title);
    setFormDescription(exam.description || '');
    // Format date for datetime-local input (expects YYYY-MM-DDTHH:mm format)
    const dateStr = exam.date.replace(' ', 'T').substring(0, 16);
    setFormDate(dateStr);
    // Format expiration date if exists
    if (exam.expirationDate) {
      const expDateStr = exam.expirationDate.replace(' ', 'T').substring(0, 16);
      setFormExpirationDate(expDateStr);
    } else {
      setFormExpirationDate('');
    }
    setFormDuration(String(exam.duration));
    setCurrentStep('details');
    setShowModal(true);
  };

  const handleUpdateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    
    setSubmitting(true);
    setError(null);

    try {
      const result = await examsApi.update(editingExam.id, {
        title: formTitle,
        description: formDescription,
        examDate: formDate,
        expirationDate: formExpirationDate || null,
        duration: parseInt(formDuration),
      });

      if (result.success) {
        setSuccessMessage('Sınav başarıyla güncellendi');
        handleCloseModal();
        fetchExams();
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(result.message || 'Sınav güncellenemedi');
      }
    } catch (err) {
      setError('Sunucu hatası oluştu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenAddModal = () => {
    setFormCourseId(courses.length > 0 ? courses[0].id : '');
    handleCloseModal();
    setShowModal(true);
  };

  const handleOpenQuestionsModal = async (exam: Exam) => {
    setSelectedExam(exam);
    await fetchExamQuestions(exam.id);
    setShowQuestionsModal(true);
  };

  const handleDeleteExistingQuestion = async (questionId: string) => {
    if (!selectedExam) return;
    
    try {
      const result = await examsApi.deleteQuestion(selectedExam.id, questionId);
      if (result.success) {
        setExistingQuestions(existingQuestions.filter(q => q.id !== questionId));
        setSuccessMessage('Soru silindi');
        fetchExams();
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err) {
      setError('Soru silinemedi');
    }
  };

  const handleAddQuestionsToExisting = async () => {
    if (!selectedExam || questions.length === 0) return;
    
    setSubmitting(true);
    try {
      const result = await examsApi.addQuestions(selectedExam.id, questions);
      if (result.success) {
        setSuccessMessage('Sorular eklendi');
        await fetchExamQuestions(selectedExam.id);
        setQuestions([]);
        fetchExams();
        setTimeout(() => setSuccessMessage(null), 3000);
      }
    } catch (err) {
      setError('Sorular eklenemedi');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm p-8 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-indigo-600" />
        <p className="text-gray-600">Sınavlar yükleniyor...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-gray-900 mb-2">Sınavlar</h1>
          <p className="text-gray-600">
            {user?.role === 'admin' && 'Tüm sınavları görüntüle ve yönet'}
            {user?.role === 'teacher' && 'Sınav oluştur ve sonuçları değerlendir'}
            {user?.role === 'student' && 'Sınavlarınızı görüntüleyin ve katılın'}
          </p>
        </div>
        {(user?.role === 'admin' || user?.role === 'teacher') && (
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Yeni Sınav Oluştur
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
        {exams.map((exam) => (
          <div key={exam.id} className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
            <div className={`h-2 ${
              exam.status === 'upcoming' ? 'bg-blue-500' :
              exam.status === 'active' ? 'bg-green-500' :
              'bg-gray-400'
            }`}></div>
            
            <div className="p-6">
              <div className="flex items-start justify-between mb-3">
                <span className={`px-2 py-1 rounded-full text-xs ${getStatusBadge(exam.status)}`}>
                  {getStatusLabel(exam.status)}
                </span>
                <span className="text-gray-900">{exam.totalPoints} Puan</span>
              </div>

              <h3 className="text-gray-900 mb-2">{exam.title}</h3>
              <p className="text-gray-600 mb-4">{exam.description}</p>

              <div className="space-y-2 mb-4 text-gray-600">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  <span>{new Date(exam.date).toLocaleString('tr-TR')}</span>
                </div>
                {exam.expirationDate && (
                  <div className="flex items-center gap-2 text-orange-600">
                    <Clock className="w-4 h-4" />
                    <span>Bitiş: {new Date(exam.expirationDate).toLocaleString('tr-TR')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Süre: {exam.duration} dakika</span>
                  <span>{exam.questionCount} soru</span>
                </div>
                <p className="text-gray-600">{exam.courseName}</p>
              </div>

              {exam.status === 'completed' && exam.score !== undefined && (
                <div className="mb-4 p-3 bg-green-50 rounded-lg">
                  <p className="text-gray-700">Sonuç</p>
                  <p className="text-green-600">{exam.score} / {exam.totalPoints}</p>
                </div>
              )}

              <div className="flex gap-2">
                {user?.role === 'student' && exam.status === 'active' && !exam.score && (
                  <button
                    onClick={() => {
                      setSelectedExam(exam);
                      setShowExamModal(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Sınava Başla
                  </button>
                )}
                {user?.role === 'student' && exam.status === 'upcoming' && (
                  <button className="flex-1 px-4 py-2 bg-gray-100 text-gray-600 rounded-lg cursor-not-allowed">
                    Henüz Başlamadı
                  </button>
                )}
                {user?.role === 'student' && exam.status === 'completed' && !exam.score && (
                  <button className="flex-1 px-4 py-2 bg-red-100 text-red-600 rounded-lg cursor-not-allowed">
                    Sınav Süresi Doldu
                  </button>
                )}
                {user?.role === 'student' && exam.status === 'completed' && exam.score !== undefined && (
                  <button className="flex-1 px-4 py-2 bg-gray-100 text-gray-600 rounded-lg cursor-not-allowed">
                    Sınav Tamamlandı
                  </button>
                )}
                {(user?.role === 'admin' || user?.role === 'teacher') && (
                  <>
                    <button 
                      onClick={() => handleOpenQuestionsModal(exam)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                      Sorular
                    </button>
                    <button 
                      onClick={() => handleEditExam(exam)}
                      className="px-3 py-2 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                      <Edit2 className="w-4 h-4 text-gray-600" />
                    </button>
                    <button
                      onClick={() => handleDeleteExam(exam.id)}
                      className="px-3 py-2 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Exam Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-gray-900 text-xl font-semibold">
                {editingExam 
                  ? 'Sınav Düzenle'
                  : (currentStep === 'details' ? 'Yeni Sınav Oluştur' : 'Sınav Soruları Ekle')
                }
              </h2>
              <button onClick={handleCloseModal} className="text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Step indicator - only show for new exams */}
            {!editingExam && (
              <div className="flex items-center mb-6">
                <div className={`flex items-center ${currentStep === 'details' ? 'text-indigo-600' : 'text-green-600'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'details' ? 'bg-indigo-600 text-white' : 'bg-green-600 text-white'}`}>
                    {currentStep === 'questions' ? <CheckCircle className="w-5 h-5" /> : '1'}
                  </div>
                  <span className="ml-2">Sınav Bilgileri</span>
                </div>
                <div className="flex-1 h-1 mx-4 bg-gray-200">
                  <div className={`h-full ${currentStep === 'questions' ? 'bg-indigo-600' : 'bg-gray-200'}`}></div>
                </div>
                <div className={`flex items-center ${currentStep === 'questions' ? 'text-indigo-600' : 'text-gray-400'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'questions' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}>
                    2
                  </div>
                  <span className="ml-2">Sorular</span>
                </div>
              </div>
            )}

            <form onSubmit={editingExam ? handleUpdateExam : handleCreateExam}>
              {(currentStep === 'details' || editingExam) && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-gray-700 mb-2">Ders Seç</label>
                    <select 
                      value={formCourseId}
                      onChange={(e) => setFormCourseId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      required
                      disabled={!!editingExam}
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
                    <label className="block text-gray-700 mb-2">Sınav Başlığı</label>
                    <input
                      type="text"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="Sınav başlığı"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-gray-700 mb-2">Açıklama</label>
                    <textarea
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="Sınav açıklaması"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-gray-700 mb-2">Başlangıç Tarihi ve Saati</label>
                      <input
                        type="datetime-local"
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 mb-2">Bitiş Tarihi ve Saati</label>
                      <input
                        type="datetime-local"
                        value={formExpirationDate}
                        onChange={(e) => setFormExpirationDate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        placeholder="Opsiyonel"
                      />
                      <p className="text-xs text-gray-500 mt-1">Boş bırakılırsa süre kullanılır</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-gray-700 mb-2">Süre (dakika)</label>
                    <input
                      type="number"
                      value={formDuration}
                      onChange={(e) => setFormDuration(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="90"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">Öğrencinin sınavı tamamlama süresi</p>
                  </div>
                </div>
              )}

              {currentStep === 'questions' && (
                <div className="space-y-6">
                  {/* Question Form */}
                  <div className="bg-gray-50 p-4 rounded-lg space-y-4">
                    <h3 className="font-medium text-gray-900">
                      {editingQuestionIndex !== null ? 'Soruyu Düzenle' : 'Yeni Soru Ekle'}
                    </h3>
                    
                    <div>
                      <label className="block text-gray-700 mb-2">Soru Tipi</label>
                      <select
                        value={currentQuestion.questionType}
                        onChange={(e) => setCurrentQuestion({
                          ...currentQuestion,
                          questionType: e.target.value as 'multiple_choice' | 'true_false' | 'short_answer'
                        })}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      >
                        <option value="multiple_choice">Çoktan Seçmeli</option>
                        <option value="true_false">Doğru/Yanlış</option>
                        <option value="short_answer">Kısa Cevap</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-2">Soru Metni</label>
                      <textarea
                        value={currentQuestion.questionText}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, questionText: e.target.value})}
                        rows={3}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        placeholder="Soruyu yazın..."
                      />
                    </div>

                    {currentQuestion.questionType === 'multiple_choice' && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-gray-700 mb-2">A Şıkkı</label>
                          <input
                            type="text"
                            value={currentQuestion.optionA}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, optionA: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-700 mb-2">B Şıkkı</label>
                          <input
                            type="text"
                            value={currentQuestion.optionB}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, optionB: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-700 mb-2">C Şıkkı</label>
                          <input
                            type="text"
                            value={currentQuestion.optionC}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, optionC: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-gray-700 mb-2">D Şıkkı</label>
                          <input
                            type="text"
                            value={currentQuestion.optionD}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, optionD: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-gray-700 mb-2">Doğru Cevap</label>
                        {currentQuestion.questionType === 'multiple_choice' ? (
                          <select
                            value={currentQuestion.correctAnswer}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          >
                            <option value="">Seçin</option>
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                            <option value="D">D</option>
                          </select>
                        ) : currentQuestion.questionType === 'true_false' ? (
                          <select
                            value={currentQuestion.correctAnswer}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          >
                            <option value="">Seçin</option>
                            <option value="true">Doğru</option>
                            <option value="false">Yanlış</option>
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={currentQuestion.correctAnswer}
                            onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            placeholder="Doğru cevabı yazın"
                          />
                        )}
                      </div>
                      <div>
                        <label className="block text-gray-700 mb-2">Puan</label>
                        <input
                          type="number"
                          value={currentQuestion.points}
                          onChange={(e) => setCurrentQuestion({...currentQuestion, points: parseInt(e.target.value) || 1})}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          min="1"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                      {editingQuestionIndex !== null ? 'Soruyu Güncelle' : 'Soruyu Ekle'}
                    </button>
                  </div>

                  {/* Questions List */}
                  {questions.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="font-medium text-gray-900">Eklenen Sorular ({questions.length})</h3>
                      <p className="text-sm text-gray-600">
                        Toplam Puan: {questions.reduce((sum, q) => sum + q.points, 0)}
                      </p>
                      {questions.map((q, index) => (
                        <div key={index} className="bg-white border border-gray-200 rounded-lg p-4 flex items-start justify-between">
                          <div className="flex-1">
                            <span className="text-sm text-gray-500">Soru {index + 1} ({q.points} puan)</span>
                            <p className="text-gray-900">{q.questionText}</p>
                            {q.questionType === 'multiple_choice' && (
                              <div className="mt-2 text-sm text-gray-600">
                                <span className="mr-4">A: {q.optionA}</span>
                                <span className="mr-4">B: {q.optionB}</span>
                                {q.optionC && <span className="mr-4">C: {q.optionC}</span>}
                                {q.optionD && <span>D: {q.optionD}</span>}
                              </div>
                            )}
                            <p className="text-sm text-green-600 mt-1">Doğru Cevap: {q.correctAnswer}</p>
                          </div>
                          <div className="flex gap-2 ml-4">
                            <button
                              type="button"
                              onClick={() => handleEditQuestion(index)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(index)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 mt-6">
                {currentStep === 'questions' && !editingExam && (
                  <button
                    type="button"
                    onClick={() => setCurrentStep('details')}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Geri
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCloseModal}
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
                  {editingExam 
                    ? 'Güncelle' 
                    : (currentStep === 'details' ? 'Devam Et' : 'Sınavı Oluştur')
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View/Edit Questions Modal */}
      {showQuestionsModal && selectedExam && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-gray-900 text-xl font-semibold">{selectedExam.title} - Sorular</h2>
              <button onClick={() => setShowQuestionsModal(false)} className="text-gray-500 hover:text-gray-700">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Existing Questions */}
            <div className="space-y-3 mb-6">
              <h3 className="font-medium text-gray-900">Mevcut Sorular ({existingQuestions.length})</h3>
              {existingQuestions.length === 0 ? (
                <p className="text-gray-500">Henüz soru eklenmemiş</p>
              ) : (
                existingQuestions.map((q, index) => (
                  <div key={q.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-start justify-between">
                    <div className="flex-1">
                      <span className="text-sm text-gray-500">Soru {index + 1} ({q.points} puan)</span>
                      <p className="text-gray-900">{q.questionText}</p>
                      {q.optionA && (
                        <div className="mt-2 text-sm text-gray-600">
                          <div>A: {q.optionA}</div>
                          <div>B: {q.optionB}</div>
                          {q.optionC && <div>C: {q.optionC}</div>}
                          {q.optionD && <div>D: {q.optionD}</div>}
                        </div>
                      )}
                      {q.correctAnswer && (
                        <p className="text-sm text-green-600 mt-1">Doğru Cevap: {q.correctAnswer}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteExistingQuestion(q.id!)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded ml-4"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add New Questions Form */}
            <div className="border-t pt-6">
              <h3 className="font-medium text-gray-900 mb-4">Yeni Soru Ekle</h3>
              <div className="bg-gray-50 p-4 rounded-lg space-y-4">
                <div>
                  <label className="block text-gray-700 mb-2">Soru Tipi</label>
                  <select
                    value={currentQuestion.questionType}
                    onChange={(e) => setCurrentQuestion({
                      ...currentQuestion,
                      questionType: e.target.value as 'multiple_choice' | 'true_false' | 'short_answer'
                    })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  >
                    <option value="multiple_choice">Çoktan Seçmeli</option>
                    <option value="true_false">Doğru/Yanlış</option>
                    <option value="short_answer">Kısa Cevap</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">Soru Metni</label>
                  <textarea
                    value={currentQuestion.questionText}
                    onChange={(e) => setCurrentQuestion({...currentQuestion, questionText: e.target.value})}
                    rows={2}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Soruyu yazın..."
                  />
                </div>

                {currentQuestion.questionType === 'multiple_choice' && (
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={currentQuestion.optionA}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, optionA: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg"
                      placeholder="A Şıkkı"
                    />
                    <input
                      type="text"
                      value={currentQuestion.optionB}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, optionB: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg"
                      placeholder="B Şıkkı"
                    />
                    <input
                      type="text"
                      value={currentQuestion.optionC}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, optionC: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg"
                      placeholder="C Şıkkı"
                    />
                    <input
                      type="text"
                      value={currentQuestion.optionD}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, optionD: e.target.value})}
                      className="px-4 py-2 border border-gray-300 rounded-lg"
                      placeholder="D Şıkkı"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-700 mb-2">Doğru Cevap</label>
                    {currentQuestion.questionType === 'multiple_choice' ? (
                      <select
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      >
                        <option value="">Seçin</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    ) : currentQuestion.questionType === 'true_false' ? (
                      <select
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      >
                        <option value="">Seçin</option>
                        <option value="true">Doğru</option>
                        <option value="false">Yanlış</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={currentQuestion.correctAnswer}
                        onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                        placeholder="Doğru cevap"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-gray-700 mb-2">Puan</label>
                    <input
                      type="number"
                      value={currentQuestion.points}
                      onChange={(e) => setCurrentQuestion({...currentQuestion, points: parseInt(e.target.value) || 1})}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      min="1"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Soruyu Listeye Ekle
                </button>
              </div>

              {/* New questions to add */}
              {questions.length > 0 && (
                <div className="mt-4 space-y-3">
                  <h4 className="text-sm font-medium text-gray-700">Eklenecek Sorular ({questions.length})</h4>
                  {questions.map((q, index) => (
                    <div key={index} className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex justify-between items-center">
                      <span className="text-sm">{q.questionText.substring(0, 50)}...</span>
                      <button
                        onClick={() => handleRemoveQuestion(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={handleAddQuestionsToExisting}
                    disabled={submitting}
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Soruları Sınava Ekle
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Take Exam Modal */}
      {showExamModal && selectedExam && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full p-6">
            <h2 className="text-gray-900 mb-4">{selectedExam.title}</h2>
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-gray-600">Süre</p>
                  <p className="text-gray-900">{selectedExam.duration} dakika</p>
                </div>
                <div>
                  <p className="text-gray-600">Soru Sayısı</p>
                  <p className="text-gray-900">{selectedExam.questionCount}</p>
                </div>
                <div>
                  <p className="text-gray-600">Toplam Puan</p>
                  <p className="text-gray-900">{selectedExam.totalPoints}</p>
                </div>
              </div>
            </div>
            <div className="mb-6">
              <p className="text-gray-700 mb-4">Sınav Kuralları:</p>
              <ul className="list-disc list-inside space-y-2 text-gray-600">
                <li>Sınava sadece bir kez girebilirsiniz</li>
                <li>Süre dolduğunda sınav otomatik olarak tamamlanacaktır</li>
                <li>Tarayıcıyı kapatırsanız sınavınız geçersiz sayılır</li>
                <li>Tüm soruları cevapladığınızdan emin olun</li>
              </ul>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowExamModal(false);
                  setSelectedExam(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                İptal
              </button>
              <button className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
                Sınava Başla
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

