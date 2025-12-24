const express = require('express');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/assignments
 * @desc    Get assignments (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('courseId').optional().isInt().withMessage('Geçersiz ders ID'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        a.id,
        a.course_id,
        c.title as course_name,
        a.title,
        a.description,
        a.due_date,
        a.total_points,
        a.created_at
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (user.role === 'student') {
      sql += ` AND a.course_id IN (
        SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'
      )`;
      params.push(user.id);
    } else if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    }

    if (courseId) {
      sql += ' AND a.course_id = ?';
      params.push(courseId);
    }

    sql += ' ORDER BY a.due_date ASC';

    const assignments = db.prepare(sql).all(...params);

    // For students, get submission status
    const result = assignments.map(assignment => {
      const data = {
        id: String(assignment.id),
        courseId: String(assignment.course_id),
        courseName: assignment.course_name,
        title: assignment.title,
        description: assignment.description,
        dueDate: assignment.due_date.split(' ')[0],
        totalPoints: assignment.total_points,
        status: 'pending',
        submissionCount: 0
      };

      if (user.role === 'student') {
        const submission = db.prepare(`
          SELECT status, grade, feedback, submitted_at
          FROM assignment_submissions
          WHERE assignment_id = ? AND student_id = ?
        `).get(assignment.id, user.id);

        if (submission) {
          data.status = submission.status;
          data.grade = submission.grade;
          data.feedback = submission.feedback;
          data.submittedDate = submission.submitted_at?.split(' ')[0];
        }
      } else {
        // For teacher/admin, get submission count
        const submissionCount = db.prepare(`
          SELECT COUNT(*) as count
          FROM assignment_submissions
          WHERE assignment_id = ?
        `).get(assignment.id);
        data.submissionCount = submissionCount?.count || 0;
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
 * @route   GET /api/assignments/:id
 * @desc    Get assignment by ID
 * @access  Private
 */
router.get('/:id', [
  authenticate,
  param('id').isInt().withMessage('Geçersiz ödev ID'),
  handleValidation
], (req, res, next) => {
  try {
    const assignment = db.prepare(`
      SELECT 
        a.id,
        a.course_id,
        c.title as course_name,
        a.title,
        a.description,
        a.due_date,
        a.total_points,
        a.created_at
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.id = ?
    `).get(req.params.id);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Ödev bulunamadı'
      });
    }

    res.json({
      success: true,
      data: {
        id: String(assignment.id),
        courseId: String(assignment.course_id),
        courseName: assignment.course_name,
        title: assignment.title,
        description: assignment.description,
        dueDate: assignment.due_date.split(' ')[0],
        totalPoints: assignment.total_points
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/assignments
 * @desc    Create new assignment
 * @access  Private/Admin/Teacher
 */
router.post('/', [
  authenticate,
  authorize('admin', 'teacher'),
  body('courseId').isInt().withMessage('Geçerli bir ders seçin'),
  body('title').trim().isLength({ min: 2 }).withMessage('Başlık en az 2 karakter olmalıdır'),
  body('description').optional().trim(),
  body('dueDate').isISO8601().withMessage('Geçerli bir tarih girin'),
  body('totalPoints').isInt({ min: 1 }).withMessage('Toplam puan en az 1 olmalıdır'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, title, description, dueDate, totalPoints } = req.body;
    const user = req.user;

    // Verify course exists
    const course = db.prepare('SELECT id, title, teacher_id FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz ders ID'
      });
    }

    // Teachers can only create assignments for their courses
    if (user.role === 'teacher' && course.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu derse ödev ekleme yetkiniz yok'
      });
    }

    const result = db.prepare(`
      INSERT INTO assignments (course_id, title, description, due_date, total_points, created_by)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(courseId, title, description || '', dueDate, totalPoints, user.id);

    res.status(201).json({
      success: true,
      message: 'Ödev başarıyla oluşturuldu',
      data: {
        id: String(result.lastInsertRowid),
        courseId: String(courseId),
        courseName: course.title,
        title,
        description: description || '',
        dueDate: dueDate.split('T')[0],
        totalPoints,
        status: 'pending'
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/assignments/:id/submit
 * @desc    Submit assignment (student)
 * @access  Private/Student
 */
router.post('/:id/submit', [
  authenticate,
  authorize('student'),
  param('id').isInt().withMessage('Geçersiz ödev ID'),
  body('submissionUrl').optional().trim(),
  body('submissionNotes').optional().trim(),
  handleValidation
], (req, res, next) => {
  try {
    const assignmentId = req.params.id;
    const { submissionUrl, submissionNotes } = req.body;
    const user = req.user;

    // Verify assignment exists
    const assignment = db.prepare('SELECT id FROM assignments WHERE id = ?').get(assignmentId);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Ödev bulunamadı'
      });
    }

    // Check if already submitted
    const existing = db.prepare(
      'SELECT id, status FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?'
    ).get(assignmentId, user.id);

    if (existing) {
      if (existing.status === 'graded') {
        return res.status(400).json({
          success: false,
          message: 'Bu ödev zaten notlandırılmış, yeniden gönderemezsiniz'
        });
      }

      // Update existing submission
      db.prepare(`
        UPDATE assignment_submissions 
        SET submission_url = ?, submission_notes = ?, submitted_at = CURRENT_TIMESTAMP, status = 'submitted'
        WHERE id = ?
      `).run(submissionUrl || '', submissionNotes || '', existing.id);

      return res.json({
        success: true,
        message: 'Ödev teslimi güncellendi'
      });
    }

    // Create new submission
    db.prepare(`
      INSERT INTO assignment_submissions (assignment_id, student_id, submission_url, submission_notes, status)
      VALUES (?, ?, ?, ?, 'submitted')
    `).run(assignmentId, user.id, submissionUrl || '', submissionNotes || '');

    res.status(201).json({
      success: true,
      message: 'Ödev başarıyla teslim edildi'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/assignments/:id/submissions
 * @desc    Get assignment submissions (admin/teacher)
 * @access  Private/Admin/Teacher
 */
router.get('/:id/submissions', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz ödev ID'),
  handleValidation
], (req, res, next) => {
  try {
    const assignmentId = req.params.id;

    const submissions = db.prepare(`
      SELECT 
        s.id,
        s.student_id,
        u.name as student_name,
        s.submission_url,
        s.submission_notes,
        s.submitted_at,
        s.grade,
        s.feedback,
        s.status
      FROM assignment_submissions s
      JOIN users u ON s.student_id = u.id
      WHERE s.assignment_id = ?
      ORDER BY s.submitted_at DESC
    `).all(assignmentId);

    res.json({
      success: true,
      data: submissions.map(s => ({
        id: String(s.id),
        studentId: String(s.student_id),
        studentName: s.student_name,
        submissionUrl: s.submission_url,
        submissionNotes: s.submission_notes,
        submittedAt: s.submitted_at,
        grade: s.grade,
        feedback: s.feedback,
        status: s.status
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/assignments/:id/grade
 * @desc    Grade assignment submission
 * @access  Private/Admin/Teacher
 */
router.post('/:id/grade', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz teslim ID'),
  body('studentId').isInt().withMessage('Geçerli bir öğrenci ID gerekli'),
  body('grade').isInt({ min: 0 }).withMessage('Not 0 veya daha büyük olmalıdır'),
  body('feedback').optional().trim(),
  handleValidation
], (req, res, next) => {
  try {
    const assignmentId = req.params.id;
    const { studentId, grade, feedback } = req.body;
    const user = req.user;

    // Get submission
    const submission = db.prepare(`
      SELECT s.id, a.total_points, a.course_id, a.title
      FROM assignment_submissions s
      JOIN assignments a ON s.assignment_id = a.id
      WHERE s.assignment_id = ? AND s.student_id = ?
    `).get(assignmentId, studentId);

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Teslim bulunamadı'
      });
    }

    if (grade > submission.total_points) {
      return res.status(400).json({
        success: false,
        message: `Not maksimum ${submission.total_points} olabilir`
      });
    }

    // Update submission
    db.prepare(`
      UPDATE assignment_submissions 
      SET grade = ?, feedback = ?, graded_by = ?, graded_at = CURRENT_TIMESTAMP, status = 'graded'
      WHERE id = ?
    `).run(grade, feedback || '', user.id, submission.id);

    // Add to grades table
    db.prepare(`
      INSERT OR REPLACE INTO grades (student_id, course_id, type, reference_id, title, score, max_score)
      VALUES (?, ?, 'assignment', ?, ?, ?, ?)
    `).run(studentId, submission.course_id, assignmentId, submission.title, grade, submission.total_points);

    res.json({
      success: true,
      message: 'Ödev notlandırıldı'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/assignments/:id
 * @desc    Delete assignment
 * @access  Private/Admin/Teacher
 */
router.delete('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz ödev ID'),
  handleValidation
], (req, res, next) => {
  try {
    const assignmentId = req.params.id;
    const user = req.user;

    const assignment = db.prepare(`
      SELECT a.*, c.teacher_id
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
      WHERE a.id = ?
    `).get(assignmentId);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Ödev bulunamadı'
      });
    }

    // Teachers can only delete their own course assignments
    if (user.role === 'teacher' && assignment.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu ödevi silme yetkiniz yok'
      });
    }

    db.prepare('DELETE FROM assignments WHERE id = ?').run(assignmentId);

    res.json({
      success: true,
      message: 'Ödev başarıyla silindi'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
