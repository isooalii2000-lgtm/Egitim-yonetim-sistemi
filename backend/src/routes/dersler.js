const express = require('express');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/courses
 * @desc    Get all courses (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('status').optional().isIn(['active', 'inactive']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const { status } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        c.id,
        c.title,
        c.description,
        c.teacher_id,
        u.name as teacher_name,
        c.duration,
        c.status,
        c.created_at,
        (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id AND status = 'active') as students
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by role
    if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    } else if (user.role === 'student') {
      // Students see only active courses they're enrolled in
      sql += ` AND c.status = ? AND c.id IN (
        SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'
      )`;
      params.push('active');
      params.push(user.id);
    }

    if (status && user.role === 'admin') {
      sql += ' AND c.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY c.created_at DESC';

    const courses = db.prepare(sql).all(...params);

    res.json({
      success: true,
      data: courses.map(course => ({
        id: String(course.id),
        title: course.title,
        description: course.description,
        teacherId: String(course.teacher_id),
        teacherName: course.teacher_name,
        duration: course.duration,
        students: course.students,
        status: course.status
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/courses/:id
 * @desc    Get course by ID
 * @access  Private
 */
router.get('/:id', [
  authenticate,
  param('id').isInt().withMessage('Geçersiz ders ID'),
  handleValidation
], (req, res, next) => {
  try {
    const user = req.user;
    const courseId = req.params.id;

    let sql = `
      SELECT 
        c.id,
        c.title,
        c.description,
        c.teacher_id,
        u.name as teacher_name,
        c.duration,
        c.status,
        c.created_at,
        (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id AND status = 'active') as students
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ?
    `;
    const params = [courseId];

    // Check access control for students
    if (user.role === 'student') {
      sql += ` AND c.id IN (
        SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'
      )`;
      params.push(user.id);
    }

    const course = db.prepare(sql).get(...params);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Ders bulunamadı'
      });
    }

    res.json({
      success: true,
      data: {
        id: String(course.id),
        title: course.title,
        description: course.description,
        teacherId: String(course.teacher_id),
        teacherName: course.teacher_name,
        duration: course.duration,
        students: course.students,
        status: course.status
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/courses
 * @desc    Create new course (admin only)
 * @access  Private/Admin
 */
router.post('/', [
  authenticate,
  authorize('admin'),
  body('title').trim().isLength({ min: 2 }).withMessage('Ders adı en az 2 karakter olmalıdır'),
  body('description').optional().trim(),
  body('teacherId').isInt().withMessage('Geçerli bir öğretmen seçin'),
  body('duration').optional().trim(),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const { title, description, teacherId, duration, status = 'active' } = req.body;

    // Verify teacher exists
    const teacher = db.prepare(
      "SELECT id, name FROM users WHERE id = ? AND role = 'teacher'"
    ).get(teacherId);

    if (!teacher) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz öğretmen ID'
      });
    }

    const result = db.prepare(`
      INSERT INTO courses (title, description, teacher_id, duration, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(title, description || '', teacherId, duration || '', status);

    res.status(201).json({
      success: true,
      message: 'Ders başarıyla oluşturuldu',
      data: {
        id: String(result.lastInsertRowid),
        title,
        description: description || '',
        teacherId: String(teacherId),
        teacherName: teacher.name,
        duration: duration || '',
        students: 0,
        status
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/courses/:id
 * @desc    Update course (admin or course teacher)
 * @access  Private/Admin/Teacher
 */
router.put('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz ders ID'),
  body('title').optional().trim().isLength({ min: 2 }).withMessage('Ders adı en az 2 karakter olmalıdır'),
  body('description').optional().trim(),
  body('teacherId').optional().isInt().withMessage('Geçerli bir öğretmen seçin'),
  body('duration').optional().trim(),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const courseId = req.params.id;
    const { title, description, teacherId, duration, status } = req.body;
    const user = req.user;

    // Get existing course
    const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Ders bulunamadı'
      });
    }

    // Teachers can only edit their own courses
    if (user.role === 'teacher' && course.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu dersi düzenleme yetkiniz yok'
      });
    }

    // Build update query
    const updates = [];
    const params = [];

    if (title) { updates.push('title = ?'); params.push(title); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (duration !== undefined) { updates.push('duration = ?'); params.push(duration); }

    // Only admin can change teacher or status
    if (user.role === 'admin') {
      if (teacherId) {
        const teacher = db.prepare(
          "SELECT id FROM users WHERE id = ? AND role = 'teacher'"
        ).get(teacherId);

        if (!teacher) {
          return res.status(400).json({
            success: false,
            message: 'Geçersiz öğretmen ID'
          });
        }
        updates.push('teacher_id = ?');
        params.push(teacherId);
      }
      if (status) { updates.push('status = ?'); params.push(status); }
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alan bulunamadı'
      });
    }

    params.push(courseId);

    db.prepare(`UPDATE courses SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    // Get updated course
    const updatedCourse = db.prepare(`
      SELECT 
        c.id,
        c.title,
        c.description,
        c.teacher_id,
        u.name as teacher_name,
        c.duration,
        c.status,
        (SELECT COUNT(*) FROM enrollments WHERE course_id = c.id AND status = 'active') as students
      FROM courses c
      JOIN users u ON c.teacher_id = u.id
      WHERE c.id = ?
    `).get(courseId);

    res.json({
      success: true,
      message: 'Ders başarıyla güncellendi',
      data: {
        id: String(updatedCourse.id),
        title: updatedCourse.title,
        description: updatedCourse.description,
        teacherId: String(updatedCourse.teacher_id),
        teacherName: updatedCourse.teacher_name,
        duration: updatedCourse.duration,
        students: updatedCourse.students,
        status: updatedCourse.status
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/courses/:id
 * @desc    Delete course (admin only)
 * @access  Private/Admin
 */
router.delete('/:id', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz ders ID'),
  handleValidation
], (req, res, next) => {
  try {
    const courseId = req.params.id;

    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Ders bulunamadı'
      });
    }

    db.prepare('DELETE FROM courses WHERE id = ?').run(courseId);

    res.json({
      success: true,
      message: 'Ders başarıyla silindi'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
