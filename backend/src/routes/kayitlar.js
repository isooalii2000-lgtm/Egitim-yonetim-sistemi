const express = require('express');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/enrollments
 * @desc    Get all enrollments (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('courseId').optional().isInt().withMessage('Geçersiz ders ID'),
  query('studentId').optional().isInt().withMessage('Geçersiz öğrenci ID'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, studentId } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        e.id,
        e.student_id,
        u.name as student_name,
        e.course_id,
        c.title as course_name,
        e.enrolled_date,
        e.status
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      JOIN courses c ON e.course_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by role
    if (user.role === 'student') {
      sql += ' AND e.student_id = ?';
      params.push(user.id);
    } else if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    }

    if (courseId) {
      sql += ' AND e.course_id = ?';
      params.push(courseId);
    }

    if (studentId && user.role === 'admin') {
      sql += ' AND e.student_id = ?';
      params.push(studentId);
    }

    sql += ' ORDER BY e.enrolled_date DESC';

    const enrollments = db.prepare(sql).all(...params);

    res.json({
      success: true,
      data: enrollments.map(e => ({
        id: String(e.id),
        studentId: String(e.student_id),
        studentName: e.student_name,
        courseId: String(e.course_id),
        courseName: e.course_name,
        enrolledDate: e.enrolled_date,
        status: e.status
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/enrollments
 * @desc    Enroll student in course (admin only)
 * @access  Private/Admin
 */
router.post('/', [
  authenticate,
  authorize('admin'),
  body('studentId').isInt().withMessage('Geçerli bir öğrenci seçin'),
  body('courseId').isInt().withMessage('Geçerli bir ders seçin'),
  handleValidation
], (req, res, next) => {
  try {
    const { studentId, courseId } = req.body;

    // Verify student exists
    const student = db.prepare(
      "SELECT id, name FROM users WHERE id = ? AND role = 'student'"
    ).get(studentId);

    if (!student) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz öğrenci ID'
      });
    }

    // Verify course exists
    const course = db.prepare('SELECT id, title FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz ders ID'
      });
    }

    // Check if already enrolled
    const existing = db.prepare(
      'SELECT id FROM enrollments WHERE student_id = ? AND course_id = ?'
    ).get(studentId, courseId);

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Öğrenci bu derse zaten kayıtlı'
      });
    }

    const result = db.prepare(`
      INSERT INTO enrollments (student_id, course_id, status)
      VALUES (?, ?, 'active')
    `).run(studentId, courseId);

    const enrollment = db.prepare(`
      SELECT enrolled_date FROM enrollments WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      message: 'Öğrenci derse başarıyla kaydedildi',
      data: {
        id: String(result.lastInsertRowid),
        studentId: String(studentId),
        studentName: student.name,
        courseId: String(courseId),
        courseName: course.title,
        enrolledDate: enrollment.enrolled_date,
        status: 'active'
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PATCH /api/enrollments/:id/status
 * @desc    Update enrollment status
 * @access  Private/Admin
 */
router.patch('/:id/status', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kayıt ID'),
  body('status').isIn(['active', 'completed', 'dropped']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const enrollmentId = req.params.id;
    const { status } = req.body;

    const enrollment = db.prepare('SELECT id FROM enrollments WHERE id = ?').get(enrollmentId);

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Kayıt bulunamadı'
      });
    }

    db.prepare('UPDATE enrollments SET status = ? WHERE id = ?').run(status, enrollmentId);

    res.json({
      success: true,
      message: 'Kayıt durumu güncellendi',
      data: { status }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/enrollments/:id
 * @desc    Remove student from course (admin only)
 * @access  Private/Admin
 */
router.delete('/:id', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kayıt ID'),
  handleValidation
], (req, res, next) => {
  try {
    const enrollmentId = req.params.id;

    const enrollment = db.prepare('SELECT id FROM enrollments WHERE id = ?').get(enrollmentId);

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Kayıt bulunamadı'
      });
    }

    db.prepare('DELETE FROM enrollments WHERE id = ?').run(enrollmentId);

    res.json({
      success: true,
      message: 'Öğrenci dersten çıkarıldı'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
