const express = require('express');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/content
 * @desc    Get course content (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('courseId').optional().isInt().withMessage('Geçersiz ders ID'),
  query('type').optional().isIn(['video', 'pdf', 'text', 'announcement', 'file']).withMessage('Geçersiz içerik türü'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, type } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        cc.id,
        cc.course_id,
        c.title as course_name,
        cc.title,
        cc.type,
        cc.content,
        cc.created_by,
        u.name as created_by_name,
        cc.created_at
      FROM course_content cc
      JOIN courses c ON cc.course_id = c.id
      JOIN users u ON cc.created_by = u.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by role - students see only enrolled course content
    if (user.role === 'student') {
      sql += ` AND cc.course_id IN (
        SELECT course_id FROM enrollments WHERE student_id = ? AND status = 'active'
      )`;
      params.push(user.id);
    } else if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    }

    if (courseId) {
      sql += ' AND cc.course_id = ?';
      params.push(courseId);
    }

    if (type) {
      sql += ' AND cc.type = ?';
      params.push(type);
    }

    sql += ' ORDER BY cc.created_at DESC';

    const contents = db.prepare(sql).all(...params);

    res.json({
      success: true,
      data: contents.map(content => ({
        id: String(content.id),
        courseId: String(content.course_id),
        courseName: content.course_name,
        title: content.title,
        type: content.type,
        content: content.content,
        createdBy: content.created_by_name,
        createdDate: content.created_at.split(' ')[0]
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/content/:id
 * @desc    Get content by ID
 * @access  Private
 */
router.get('/:id', [
  authenticate,
  param('id').isInt().withMessage('Geçersiz içerik ID'),
  handleValidation
], (req, res, next) => {
  try {
    const content = db.prepare(`
      SELECT 
        cc.id,
        cc.course_id,
        c.title as course_name,
        cc.title,
        cc.type,
        cc.content,
        cc.created_by,
        u.name as created_by_name,
        cc.created_at
      FROM course_content cc
      JOIN courses c ON cc.course_id = c.id
      JOIN users u ON cc.created_by = u.id
      WHERE cc.id = ?
    `).get(req.params.id);

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'İçerik bulunamadı'
      });
    }

    res.json({
      success: true,
      data: {
        id: String(content.id),
        courseId: String(content.course_id),
        courseName: content.course_name,
        title: content.title,
        type: content.type,
        content: content.content,
        createdBy: content.created_by_name,
        createdDate: content.created_at.split(' ')[0]
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/content
 * @desc    Create new course content
 * @access  Private/Admin/Teacher
 */
router.post('/', [
  authenticate,
  authorize('admin', 'teacher'),
  body('courseId').isInt().withMessage('Geçerli bir ders seçin'),
  body('title').trim().isLength({ min: 2 }).withMessage('Başlık en az 2 karakter olmalıdır'),
  body('type').isIn(['video', 'pdf', 'text', 'announcement', 'file']).withMessage('Geçersiz içerik türü'),
  body('content').trim().notEmpty().withMessage('İçerik gereklidir'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, title, type, content } = req.body;
    const user = req.user;

    // Verify course exists
    const course = db.prepare('SELECT id, title, teacher_id FROM courses WHERE id = ?').get(courseId);

    if (!course) {
      return res.status(400).json({
        success: false,
        message: 'Geçersiz ders ID'
      });
    }

    // Teachers can only add content to their courses
    if (user.role === 'teacher' && course.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu derse içerik ekleme yetkiniz yok'
      });
    }

    const result = db.prepare(`
      INSERT INTO course_content (course_id, title, type, content, created_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(courseId, title, type, content, user.id);

    res.status(201).json({
      success: true,
      message: 'İçerik başarıyla eklendi',
      data: {
        id: String(result.lastInsertRowid),
        courseId: String(courseId),
        courseName: course.title,
        title,
        type,
        content,
        createdBy: user.name,
        createdDate: new Date().toISOString().split('T')[0]
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/content/:id
 * @desc    Update course content
 * @access  Private/Admin/Teacher
 */
router.put('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz içerik ID'),
  body('title').optional().trim().isLength({ min: 2 }).withMessage('Başlık en az 2 karakter olmalıdır'),
  body('type').optional().isIn(['video', 'pdf', 'text', 'announcement', 'file']).withMessage('Geçersiz içerik türü'),
  body('content').optional().trim().notEmpty().withMessage('İçerik boş olamaz'),
  handleValidation
], (req, res, next) => {
  try {
    const contentId = req.params.id;
    const { title, type, content } = req.body;
    const user = req.user;

    // Get existing content with course info
    const existingContent = db.prepare(`
      SELECT cc.*, c.teacher_id
      FROM course_content cc
      JOIN courses c ON cc.course_id = c.id
      WHERE cc.id = ?
    `).get(contentId);

    if (!existingContent) {
      return res.status(404).json({
        success: false,
        message: 'İçerik bulunamadı'
      });
    }

    // Teachers can only edit content of their courses
    if (user.role === 'teacher' && existingContent.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu içeriği düzenleme yetkiniz yok'
      });
    }

    // Build update query
    const updates = [];
    const params = [];

    if (title) { updates.push('title = ?'); params.push(title); }
    if (type) { updates.push('type = ?'); params.push(type); }
    if (content) { updates.push('content = ?'); params.push(content); }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alan bulunamadı'
      });
    }

    params.push(contentId);

    db.prepare(`UPDATE course_content SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    res.json({
      success: true,
      message: 'İçerik başarıyla güncellendi'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/content/:id
 * @desc    Delete course content
 * @access  Private/Admin/Teacher
 */
router.delete('/:id', [
  authenticate,
  authorize('admin', 'teacher'),
  param('id').isInt().withMessage('Geçersiz içerik ID'),
  handleValidation
], (req, res, next) => {
  try {
    const contentId = req.params.id;
    const user = req.user;

    const content = db.prepare(`
      SELECT cc.*, c.teacher_id
      FROM course_content cc
      JOIN courses c ON cc.course_id = c.id
      WHERE cc.id = ?
    `).get(contentId);

    if (!content) {
      return res.status(404).json({
        success: false,
        message: 'İçerik bulunamadı'
      });
    }

    // Teachers can only delete content of their courses
    if (user.role === 'teacher' && content.teacher_id !== user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bu içeriği silme yetkiniz yok'
      });
    }

    db.prepare('DELETE FROM course_content WHERE id = ?').run(contentId);

    res.json({
      success: true,
      message: 'İçerik başarıyla silindi'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
