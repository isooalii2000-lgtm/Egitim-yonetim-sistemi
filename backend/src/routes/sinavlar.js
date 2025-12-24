const express = require('express');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * Helper function to calculate dynamic exam status based on current time
 */
function calculateExamStatus(examDate, expirationDate, duration, dbStatus) {
  const now = new Date();
  const examStart = new Date(examDate);

  // Use expiration date if provided, otherwise calculate from duration
  let examEnd;
  if (expirationDate) {
    examEnd = new Date(expirationDate);
  } else {
    examEnd = new Date(examStart.getTime() + duration * 60 * 1000);
  }

  // If the exam has been manually marked as completed, keep it
  if (dbStatus === 'completed') {
    return 'completed';
  }

  // Calculate status based on current time
  if (now < examStart) {
    return 'upcoming';
  } else if (now >= examStart && now <= examEnd) {
    return 'active';
  } else {
    return 'completed'; // Exam time has passed
  }
}

/**
 * @route   GET /api/exams
 * @desc    Get exams (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('courseId').optional().isInt().withMessage('Geçersiz ders ID'),
  query('status').optional().isIn(['upcoming', 'active', 'completed']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, status } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        e.id,
        e.course_id,
        c.title as course_name,
        e.title,
        e.description,
        e.exam_date,
        e.expiration_date,
        e.duration,
        e.total_points,
        e.question_count,
        e.status,
        e.created_at
      FROM exams e
      JOIN courses c ON e.course_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (user.role === 'student') {
      sql += ` AND e.course_id IN (
        SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'
      )`;
      params.push(user.id);
    } else if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    }

    if (courseId) {
      sql += ' AND e.course_id = ?';
      params.push(courseId);
    }

    if (status) {
      sql += ' AND e.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY e.exam_date ASC';

    const exams = db.prepare(sql).all(...params);

    // For students, get their exam results
    const result = exams.map(exam => {
      // Calculate dynamic status based on current time
      const dynamicStatus = calculateExamStatus(exam.exam_date, exam.expiration_date, exam.duration, exam.status);

      const data = {
        id: String(exam.id),
        courseId: String(exam.course_id),
        courseName: exam.course_name,
        title: exam.title,
        description: exam.description,
        date: exam.exam_date,
        expirationDate: exam.expiration_date,
        duration: exam.duration,
        totalPoints: exam.total_points,
        questionCount: exam.question_count,
        status: dynamicStatus
      };

      if (user.role === 'student') {
        const examResult = db.prepare(`
          SELECT score, attempt_date, status
          FROM exam_results
          WHERE exam_id = ? AND student_id = ?
        `).get(exam.id, user.id);

        if (examResult) {
          data.score = examResult.score;
          data.attemptDate = examResult.attempt_date;
          data.resultStatus = examResult.status;
          // If student has already taken the exam, mark as completed for them
          if (examResult.status === 'completed') {
            data.status = 'completed';
          }
        }
      }

      return data;
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/exams/:id
 * @desc    Get exam by ID
 * @access  Private
 */
router.get('/:id', [
  authenticate,
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  handleValidation
], (req, res, next) => {
  try {
    const exam = db.prepare(`
      SELECT 
        e.id,
        e.course_id,
        c.title as course_name,
        e.title,
        e.description,
        e.exam_date,
        e.expiration_date,
        e.duration,
        e.total_points,
        e.question_count,
        e.status,
        e.created_at
      FROM exams e
      JOIN courses c ON e.course_id = c.id
      WHERE e.id = ?
    `).get(req.params.id);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    // Calculate dynamic status
    const dynamicStatus = calculateExamStatus(exam.exam_date, exam.expiration_date, exam.duration, exam.status);

    res.json({
      success: true,
      data: {
        id: String(exam.id),
        courseId: String(exam.course_id),
        courseName: exam.course_name,
        title: exam.title,
        description: exam.description,
        date: exam.exam_date,
        expirationDate: exam.expiration_date,
        duration: exam.duration,
        totalPoints: exam.total_points,
        questionCount: exam.question_count,
        status: dynamicStatus
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/exams
 * @desc    Create new exam
 * @access  Private/Admin/Teacher
 */
router.post('/', [
  authenticate,
  authorize('admin', 'teacher'),
  body('courseId').isInt().withMessage('Geçerli bir ders seçin'),
  body('title').trim().isLength({ min: 2 }).withMessage('Başlık en az 2 karakter olmalıdır'),
  body('description').optional().trim(),
  body('examDate').isISO8601().withMessage('Geçerli bir tarih girin'),
  body('expirationDate').optional().isISO8601().withMessage('Geçerli bir bitiş tarihi girin'),
  body('duration').isInt({ min: 1 }).withMessage('Süre en az 1 dakika olmalıdır'),
  body('totalPoints').isInt({ min: 1 }).withMessage('Toplam puan en az 1 olmalıdır'),
  body('questionCount').isInt({ min: 1 }).withMessage('Soru sayısı en az 1 olmalıdır'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, title, description, examDate, expirationDate, duration, totalPoints, questionCount } = req.body;
    const user = req.user;

    // Verify course exists
    const course = db.prepare('SELECT id, title, teacher_id FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz ders ID'
      });
    }

    // Teachers can only create exams for their courses
    if (user.role === 'teacher' && course.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu ders için sınav oluşturma yetkiniz yok'
      });
    }

    const result = db.prepare(`
      INSERT INTO exams (course_id, title, description, exam_date, expiration_date, duration, total_points, question_count, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', ?)
    `).run(courseId, title, description || '', examDate, expirationDate || null, duration, totalPoints, questionCount, user.id);

    res.status(201).json({
      success: true,
      message: 'Sınav başarıyla oluşturuldu',
      data: {
        id: String(result.lastInsertRowid),
        courseId: String(courseId),
        courseName: course.title,
        title,
        description: description || '',
        date: examDate,
        expirationDate: expirationDate || null,
        duration,
        totalPoints,
        questionCount,
        status: 'upcoming'
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/exams/:id
 * @desc    Update exam
 * @access  Private/Admin/Teacher
 */
router.put('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  body('title').optional().trim().isLength({ min: 2 }).withMessage('Başlık en az 2 karakter olmalıdır'),
  body('description').optional().trim(),
  body('examDate').optional().isISO8601().withMessage('Geçerli bir tarih girin'),
  body('expirationDate').optional(),
  body('duration').optional().isInt({ min: 1 }).withMessage('Süre en az 1 dakika olmalıdır'),
  body('totalPoints').optional().isInt({ min: 1 }).withMessage('Toplam puan en az 1 olmalıdır'),
  body('questionCount').optional().isInt({ min: 1 }).withMessage('Soru sayısı en az 1 olmalıdır'),
  body('status').optional().isIn(['upcoming', 'active', 'completed']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const { title, description, examDate, expirationDate, duration, totalPoints, questionCount, status } = req.body;
    const user = req.user;

    const exam = db.prepare(`
      SELECT e.*, c.teacher_id
      FROM exams e
      JOIN courses c ON e.course_id = c.id
      WHERE e.id = ?
    `).get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    // Teachers can only edit their course exams
    if (user.role === 'teacher' && exam.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu sınavı düzenleme yetkiniz yok'
      });
    }

    // Build update query
    const updates = [];
    const params = [];

    if (title) { updates.push('title = ?'); params.push(title); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (examDate) { updates.push('exam_date = ?'); params.push(examDate); }
    if (expirationDate !== undefined) { updates.push('expiration_date = ?'); params.push(expirationDate || null); }
    if (duration) { updates.push('duration = ?'); params.push(duration); }
    if (totalPoints) { updates.push('total_points = ?'); params.push(totalPoints); }
    if (questionCount) { updates.push('question_count = ?'); params.push(questionCount); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alan bulunamadı'
      });
    }

    params.push(examId);

    db.prepare(`UPDATE exams SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    res.json({
      success: true,
      message: 'Sınav başarıyla güncellendi'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PATCH /api/exams/:id/status
 * @desc    Update exam status
 * @access  Private/Admin/Teacher
 */
router.patch('/:id/status', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  body('status').isIn(['upcoming', 'active', 'completed']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const { status } = req.body;

    const exam = db.prepare('SELECT id FROM exams WHERE id = ?').get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    db.prepare('UPDATE exams SET status = ? WHERE id = ?').run(status, examId);

    res.json({
      success: true,
      message: 'Sınav durumu güncellendi',
      data: { status }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/exams/:id/start
 * @desc    Start exam (student)
 * @access  Private/Student
 */
router.post('/:id/start', [
  authenticate,
  authorize('student'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const user = req.user;

    // Check if exam exists and is active
    const exam = db.prepare('SELECT * FROM exams WHERE id = ? AND status = ?').get(examId, 'active');

    if (!exam) {
      return res.status(400).json({
        success: false,
        message: 'Bu sınav şu anda aktif değil'
      });
    }

    // Check if already attempted
    const existing = db.prepare(
      'SELECT id, status FROM exam_results WHERE exam_id = ? AND student_id = ?'
    ).get(examId, user.id);

    if (existing) {
      if (existing.status === 'completed') {
        return res.status(400).json({
          success: false,
          message: 'Bu sınava zaten girdiniz'
        });
      }

      return res.json({
        success: true,
        message: 'Sınav devam ediyor',
        data: { resultId: String(existing.id) }
      });
    }

    // Create new exam result
    const result = db.prepare(`
      INSERT INTO exam_results (exam_id, student_id, status)
      VALUES (?, ?, 'in_progress')
    `).run(examId, user.id);

    res.status(201).json({
      success: true,
      message: 'Sınav başladı',
      data: { resultId: String(result.lastInsertRowid) }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/exams/:id/submit
 * @desc    Submit exam (student)
 * @access  Private/Student
 */
router.post('/:id/submit', [
  authenticate,
  authorize('student'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  body('score').isInt({ min: 0 }).withMessage('Geçerli bir puan girin'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const { score } = req.body;
    const user = req.user;

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    if (score > exam.total_points) {
      return res.status(400).json({
        success: false,
        message: `Puan maksimum ${exam.total_points} olabilir`
      });
    }

    // Update exam result
    const result = db.prepare(`
      UPDATE exam_results 
      SET score = ?, status = 'completed', attempt_date = CURRENT_TIMESTAMP
      WHERE exam_id = ? AND student_id = ?
    `).run(score, examId, user.id);

    if (result.changes === 0) {
      // Create new result if doesn't exist
      db.prepare(`
        INSERT INTO exam_results (exam_id, student_id, score, status)
        VALUES (?, ?, ?, 'completed')
      `).run(examId, user.id, score);
    }

    // Add to grades
    db.prepare(`
      INSERT OR REPLACE INTO grades (student_id, course_id, type, reference_id, title, score, max_score)
      VALUES (?, ?, 'exam', ?, ?, ?, ?)
    `).run(user.id, exam.course_id, examId, exam.title, score, exam.total_points);

    res.json({
      success: true,
      message: 'Sınav tamamlandı',
      data: { score, totalPoints: exam.total_points }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/exams/:id/results
 * @desc    Get exam results (admin/teacher)
 * @access  Private/Admin/Teacher
 */
router.get('/:id/results', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;

    const results = db.prepare(`
      SELECT 
        r.id,
        r.student_id,
        u.name as student_name,
        r.score,
        r.attempt_date,
        r.status,
        e.total_points
      FROM exam_results r
      JOIN users u ON r.student_id = u.id
      JOIN exams e ON r.exam_id = e.id
      WHERE r.exam_id = ?
      ORDER BY r.score DESC
    `).all(examId);

    res.json({
      success: true,
      data: results.map(r => ({
        id: String(r.id),
        studentId: String(r.student_id),
        studentName: r.student_name,
        score: r.score,
        totalPoints: r.total_points,
        attemptDate: r.attempt_date,
        status: r.status
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/exams/:id
 * @desc    Delete exam
 * @access  Private/Admin/Teacher
 */
router.delete('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const user = req.user;

    const exam = db.prepare(`
      SELECT e.*, c.teacher_id
      FROM exams e
      JOIN courses c ON e.course_id = c.id
      WHERE e.id = ?
    `).get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    // Teachers can only delete their own course exams
    if (user.role === 'teacher' && exam.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu sınavı silme yetkiniz yok'
      });
    }

    db.prepare('DELETE FROM exams WHERE id = ?').run(examId);

    res.json({
      success: true,
      message: 'Sınav başarıyla silindi'
    });
  } catch (error) {
    next(error);
  }
});

// ============================================
// EXAM QUESTIONS ROUTES
// ============================================

/**
 * @route   GET /api/exams/:id/questions
 * @desc    Get exam questions
 * @access  Private
 */
router.get('/:id/questions', [
  authenticate,
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const user = req.user;

    const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    const questions = db.prepare(`
      SELECT id, question_text, question_type, option_a, option_b, option_c, option_d, 
             ${user.role === 'student' ? '' : 'correct_answer,'} points, order_num
      FROM exam_questions
      WHERE exam_id = ?
      ORDER BY order_num ASC
    `).all(examId);

    // For students, hide correct answers unless exam is completed
    const formattedQuestions = questions.map(q => ({
      id: String(q.id),
      questionText: q.question_text,
      questionType: q.question_type,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
      correctAnswer: user.role !== 'student' ? q.correct_answer : undefined,
      points: q.points,
      orderNum: q.order_num
    }));

    res.json({
      success: true,
      data: formattedQuestions
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/exams/:id/questions
 * @desc    Add questions to exam
 * @access  Private/Admin/Teacher
 */
router.post('/:id/questions', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz sınav ID'),
  body('questions').isArray({ min: 1 }).withMessage('En az bir soru gerekli'),
  body('questions.*.questionText').notEmpty().withMessage('Soru metni gerekli'),
  body('questions.*.questionType').isIn(['multiple_choice', 'true_false', 'short_answer']).withMessage('Geçersiz soru tipi'),
  body('questions.*.correctAnswer').notEmpty().withMessage('Doğru cevap gerekli'),
  body('questions.*.points').optional().isInt({ min: 1 }).withMessage('Puan en az 1 olmalı'),
  handleValidation
], (req, res, next) => {
  try {
    const examId = req.params.id;
    const { questions } = req.body;
    const user = req.user;

    const exam = db.prepare(`
      SELECT e.*, c.teacher_id
      FROM exams e
      JOIN courses c ON e.course_id = c.id
      WHERE e.id = ?
    `).get(examId);

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: 'Sınav bulunamadı'
      });
    }

    if (user.role === 'teacher' && exam.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu sınava soru ekleme yetkiniz yok'
      });
    }

    // Get current max order
    const maxOrder = db.prepare('SELECT MAX(order_num) as maxOrder FROM exam_questions WHERE exam_id = ?').get(examId);
    let orderNum = (maxOrder.maxOrder || 0) + 1;

    const insertStmt = db.prepare(`
      INSERT INTO exam_questions (exam_id, question_text, question_type, option_a, option_b, option_c, option_d, correct_answer, points, order_num)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertedIds = [];

    for (const q of questions) {
      const result = insertStmt.run(
        examId,
        q.questionText,
        q.questionType,
        q.optionA || null,
        q.optionB || null,
        q.optionC || null,
        q.optionD || null,
        q.correctAnswer,
        q.points || 1,
        orderNum++
      );
      insertedIds.push(String(result.lastInsertRowid));
    }

    // Update exam question count
    const questionCount = db.prepare('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?').get(examId);
    db.prepare('UPDATE exams SET question_count = ? WHERE id = ?').run(questionCount.count, examId);

    res.status(201).json({
      success: true,
      message: `${questions.length} soru başarıyla eklendi`,
      data: { questionIds: insertedIds }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/exams/:examId/questions/:questionId
 * @desc    Update a question
 * @access  Private/Admin/Teacher
 */
router.put('/:examId/questions/:questionId', [
  authenticate,
  authorize('admin', 'teacher'),
  param('examId').isInt().withMessage('Geçersiz sınav ID'),
  param('questionId').isInt().withMessage('Geçersiz soru ID'),
  handleValidation
], (req, res, next) => {
  try {
    const { examId, questionId } = req.params;
    const { questionText, questionType, optionA, optionB, optionC, optionD, correctAnswer, points } = req.body;

    const question = db.prepare('SELECT * FROM exam_questions WHERE id = ? AND exam_id = ?').get(questionId, examId);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Soru bulunamadı'
      });
    }

    const updates = [];
    const params = [];

    if (questionText) { updates.push('question_text = ?'); params.push(questionText); }
    if (questionType) { updates.push('question_type = ?'); params.push(questionType); }
    if (optionA !== undefined) { updates.push('option_a = ?'); params.push(optionA); }
    if (optionB !== undefined) { updates.push('option_b = ?'); params.push(optionB); }
    if (optionC !== undefined) { updates.push('option_c = ?'); params.push(optionC); }
    if (optionD !== undefined) { updates.push('option_d = ?'); params.push(optionD); }
    if (correctAnswer) { updates.push('correct_answer = ?'); params.push(correctAnswer); }
    if (points) { updates.push('points = ?'); params.push(points); }

    if (updates.length > 0) {
      params.push(questionId);
      db.prepare(`UPDATE exam_questions SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }

    res.json({
      success: true,
      message: 'Soru güncellendi'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/exams/:examId/questions/:questionId
 * @desc    Delete a question
 * @access  Private/Admin/Teacher
 */
router.delete('/:examId/questions/:questionId', [
  authenticate,
  authorize('admin', 'teacher'),
  param('examId').isInt().withMessage('Geçersiz sınav ID'),
  param('questionId').isInt().withMessage('Geçersiz soru ID'),
  handleValidation
], (req, res, next) => {
  try {
    const { examId, questionId } = req.params;

    const result = db.prepare('DELETE FROM exam_questions WHERE id = ? AND exam_id = ?').run(questionId, examId);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: 'Soru bulunamadı'
      });
    }

    // Update exam question count
    const questionCount = db.prepare('SELECT COUNT(*) as count FROM exam_questions WHERE exam_id = ?').get(examId);
    db.prepare('UPDATE exams SET question_count = ? WHERE id = ?').run(questionCount.count, examId);

    res.json({
      success: true,
      message: 'Soru silindi'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
